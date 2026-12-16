"""16/12 thầy: vào ca sớm hơn 45 phút thì xin thêm giờ, quản lý duyệt bằng luồng "Yêu cầu đổi giờ" có sẵn.
Cửa cho Trợ lý: ca sắp tới (sap), xin-them-gio, them-gio. Tên giả, SQLite trong bộ nhớ."""
import datetime as dt

import pytest
from fastapi import HTTPException
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models_all  # noqa: F401
from app.core import auth
from app.core import models as CM
from app.core.db import Base, get_db
from app.core.deps import Me
from app.dang_ky_ca import api, ca_truc
from app.dang_ky_ca import models as M
from app.dang_ky_ca.ca_truc import ca_ngay, gio_lam
from app.dang_ky_ca.luat import SLOTS, key, thu_hai

KHOA = "k" * 64
QL = Me("NS09", "QL giả", None, "ql")


def o(thu, h):
    return key(thu, next(i for i, x in enumerate(SLOTS) if x["h"] == h))


@pytest.fixture()
def may(monkeypatch):
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    db = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    for i in ("NS01", "NS02", "NS03"):
        db.add(CM.Staff(id=i, name="GV giả " + i, role="gv", shift_role="gv", login_code_hash=i, active=True))
    db.add(CM.Staff(id="NS09", name="QL giả", role="ql", shift_role="ql", login_code_hash="NS09", active=True))
    db.commit()
    monkeypatch.setattr(auth, "khoa_tro_ly", lambda: KHOA)
    monkeypatch.setattr(auth, "_client", lambda req: "127.0.0.1")
    app = FastAPI()
    app.include_router(ca_truc.router)
    app.dependency_overrides[get_db] = lambda: db
    yield TestClient(app), db
    db.close()


H = {"x-tro-ly-khoa": KHOA}
W = dt.date(2026, 12, 14)  # T2


def lich(db, w=W, chot=True, sel=None):
    if chot:
        db.add(M.CaWeek(start=w, locked_at=dt.datetime(2026, 12, 13, 21), locked_by="QL giả · NS09"))
    for sid in ("NS01", "NS02", "NS03"):
        s = sel or [o(1, h) for h in (20, 21, 22)]
        db.add(M.CaReg(week=w, staff_id=sid, sel=s, sel_gui=s, status="gui", rieng={}, tang=[]))
    db.commit()


def test_sap_la_cac_quang_con_lai_trong_ngay():
    lam = {"A": {8, 9, 14, 15, 20}, "B": {19, 20, 21, 22, 23, 0, 1}}
    dang, sap = ca_ngay(lam, {14: "A"}, dt.datetime(2026, 12, 15, 9, 30))
    assert [(x["ten"], x["tu"][11:16]) for x in dang] == [("A", "08:00")]
    assert [(x["ten"], x["tu"][11:16], x["den"][11:16], x["check"]) for x in sap] == [
        ("A", "14:00", "16:00", True), ("B", "19:00", "02:00", False), ("A", "20:00", "21:00", False)]


def test_tuan_da_chot_doc_lich_da_duyet(may):
    _, db = may
    lich(db)
    r = db.get(M.CaReg, (W, "NS01"))
    r.sel = sorted(r.sel + [o(1, 19)])  # quản lý duyệt thêm giờ: sel đổi, sel_gui giữ lần gửi
    db.commit()
    lam, _, nguon = gio_lam(db, dt.date(2026, 12, 15), list(db.query(CM.Staff).filter(CM.Staff.shift_role == "gv")))
    assert nguon == "web" and lam["GV giả NS01"] == {19, 20, 21, 22} and lam["GV giả NS02"] == {20, 21, 22}


def test_xin_them_gio_lam_tron_va_tao_yeu_cau(may):
    c, db = may
    lich(db)
    x = c.post("/api/tro-ly/xin-them-gio", headers=H, json={"sid": "NS01", "tu": "2026-12-15T17:40:00", "den": "2026-12-15T20:00:00", "ly": "học viên chờ"})
    assert x.status_code == 200, x.text
    assert x.json() == {"ok": True, "tu": "2026-12-15T18:00:00", "den": "2026-12-15T20:00:00"}
    y = db.get(M.CaReg, (W, "NS01")).yc
    assert y["them"] == [o(1, 18), o(1, 19)] and y["bo"] == [] and y["ly"] == "Vào ca sớm: học viên chờ" and y["nguon"] == "tro-ly"
    again = c.post("/api/tro-ly/xin-them-gio", headers=H, json={"sid": "NS01", "tu": "2026-12-15T18:40:00", "den": "2026-12-15T20:00:00"})
    assert again.status_code == 409 and "chờ Quản lý duyệt" in again.json()["detail"]


@pytest.mark.parametrize("bam,tu,o_them", [
    ("12:20", "12:00", [12, 13]),
    ("12:30", "13:00", [13]),
    ("12:50", "13:00", [13]),
    ("13:14", "13:00", [13]),
])
def test_lam_tron_theo_moc_30_phut(may, bam, tu, o_them):
    """Thầy 16/12: "tính tròn dưới tròn trên theo mốc :30". Ca 14:00."""
    c, db = may
    lich(db, sel=[o(1, h) for h in (14, 15, 16)])
    x = c.post("/api/tro-ly/xin-them-gio", headers=H, json={"sid": "NS01", "tu": f"2026-12-15T{bam}:00", "den": "2026-12-15T14:00:00"})
    assert x.status_code == 200, x.text
    assert x.json() == {"ok": True, "tu": f"2026-12-15T{tu}:00", "den": "2026-12-15T14:00:00"}
    assert db.get(M.CaReg, (W, "NS01")).yc["them"] == [o(1, h) for h in o_them]


@pytest.mark.parametrize("tu,den,ma,chu", [
    ("2026-12-15T13:00:00", "2026-12-15T20:00:00", 400, "tối đa 6 tiếng"),
    ("2026-12-15T17:40:00", "2026-12-15T19:00:00", 409, "không có ca bắt đầu lúc 19:00"),
    ("2026-12-15T21:00:00", "2026-12-15T20:00:00", 400, "phải sau"),
])
def test_xin_them_gio_loi_co_cau_tieng_viet(may, tu, den, ma, chu):
    c, db = may
    lich(db)
    x = c.post("/api/tro-ly/xin-them-gio", headers=H, json={"sid": "NS01", "tu": tu, "den": den})
    assert x.status_code == ma and chu in x.json()["detail"]


def test_chua_chot_va_sai_khoa(may):
    c, db = may
    lich(db, chot=False)
    x = c.post("/api/tro-ly/xin-them-gio", headers=H, json={"sid": "NS01", "tu": "2026-12-15T18:00:00", "den": "2026-12-15T20:00:00"})
    assert x.status_code == 409 and "chưa chốt" in x.json()["detail"]
    assert c.post("/api/tro-ly/xin-them-gio", headers={"x-tro-ly-khoa": "sai"}, json={"sid": "NS01", "tu": "a", "den": "b"}).status_code == 403


def test_quan_ly_duyet_hoac_tu_choi_co_ly_do_tro_ly_doc_duoc(may):
    c, db = may
    w = thu_hai((dt.datetime.now() - dt.timedelta(hours=3)).date())
    lich(db, w=w)
    r = db.get(M.CaReg, (w, "NS01"))
    r.yc = {"them": [o(1, 19)], "bo": [], "ly": "Vào ca sớm", "at": "2026-12-15T18:40", "nguon": "tro-ly", "tu": "x", "den": "y"}
    db.commit()
    assert c.get("/api/tro-ly/them-gio", headers=H, params={"sid": "NS01"}).json()["yc"]["nguon"] == "tro-ly"
    with pytest.raises(HTTPException) as e:  # vào ca sớm: từ chối phải có lý do
        api.duyet_doi(api.DuyetIn(tuan=w.isoformat(), sid="NS01", ok=False, ly="  "), db, QL, 1)
    assert e.value.status_code == 400 and "lý do" in e.value.detail and db.get(M.CaReg, (w, "NS01")).yc
    api.duyet_doi(api.DuyetIn(tuan=w.isoformat(), sid="NS01", ok=False, ly="ca 19h đủ người"), db, QL, 1)
    kq = c.get("/api/tro-ly/them-gio", headers=H, params={"sid": "NS01"}).json()
    assert kq["yc"] is None and kq["kq"] == {"tt": "no", "ai": "QL giả", "ly": "ca 19h đủ người", "nguon": "tro-ly", "tu": "x", "den": "y"}
    r.yc = {"them": [o(1, 19)], "bo": [], "ly": "Vào ca sớm", "at": "2026-12-15T18:40", "nguon": "tro-ly", "tu": "x", "den": "y"}
    db.commit()
    api.duyet_doi(api.DuyetIn(tuan=w.isoformat(), sid="NS01", ok=True), db, QL, 1)
    kq = c.get("/api/tro-ly/them-gio", headers=H, params={"sid": "NS01"}).json()["kq"]
    assert kq["tt"] == "ok" and kq["ly"] == "" and o(1, 19) in db.get(M.CaReg, (w, "NS01")).sel


def test_yeu_cau_doi_gio_thuong_tu_choi_khong_can_ly_do(may):
    _, db = may
    lich(db)
    r = db.get(M.CaReg, (W, "NS02"))
    r.yc = {"them": [o(1, 19)], "bo": [], "ly": "", "at": "2026-12-15T18:40"}
    db.commit()
    api.duyet_doi(api.DuyetIn(tuan=W.isoformat(), sid="NS02", ok=False), db, QL, 1)
    assert r.yc is None and r.yc_kq == {"tt": "no", "ai": "QL giả", "ly": ""}
