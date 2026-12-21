"""16/12 14:27 thầy: "ông luon cho đếm ngược tới thời điểm vào ca tiếp tới".
/api/tro-ly/ca-truc trả thêm `ke`: mỗi GV một ca kế tiếp (bắt đầu sau giờ hiện tại), từ hôm nay tới hết 14 ngày vận hành sau:
id, ten, tu, den.
Tên giả, SQLite trong bộ nhớ, không đọc sheet thật."""
import datetime as dt

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models_all  # noqa: F401
from app.core import auth
from app.core import models as CM
from app.core.db import Base, get_db
from app.dang_ky_ca import ca_truc
from app.dang_ky_ca import models as M
from app.dang_ky_ca.ca_truc import tra_ca_truc
from app.dang_ky_ca.luat import SLOTS, key

KHOA = "k" * 64
W = dt.date(2026, 12, 14)  # T2
GV = ("NS01", "NS02", "NS03")


def o(thu, h):
    return key(thu, next(i for i, x in enumerate(SLOTS) if x["h"] == h))


@pytest.fixture()
def db(monkeypatch):
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    s = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    for i in GV:
        s.add(CM.Staff(id=i, name="GV giả " + i, role="gv", shift_role="gv", login_code_hash=i, active=True))
    s.commit()
    monkeypatch.setattr(ca_truc, "_sheet", lambda ngan: None)  # không đọc sheet tải về của máy thật
    monkeypatch.setattr(auth, "khoa_tro_ly", lambda: KHOA)
    monkeypatch.setattr(auth, "_client", lambda req: "127.0.0.1")
    yield s
    s.close()


def tuan(db, w, lich, chot=True, nhap=None):
    """lich: {sid: [ô]} = lần gửi (sel_gui); tuần chốt thì sel = lịch chính thức. nhap: sel nháp của tuần chưa chốt."""
    if chot:
        db.add(M.CaWeek(start=w, locked_at=dt.datetime(2026, 12, 13, 21), locked_by="QL giả · NS09"))
    for sid, s in lich.items():
        db.add(M.CaReg(week=w, staff_id=sid, sel=(nhap or {}).get(sid, s), sel_gui=s, status="gui", rieng={}, tang=[]))
    db.commit()


def ke(db, luc):
    return [(x["id"], x["tu"], x["den"]) for x in tra_ca_truc(db, luc)["ke"]]


def test_moi_gv_mot_ca_ke_tiep_trong_ngay(db):
    tuan(db, W, {sid: [o(1, 14), o(1, 20), o(1, 21)] for sid in GV})
    assert ke(db, dt.datetime(2026, 12, 15, 9, 0)) == [
        (sid, "2026-12-15T14:00:00", "2026-12-15T15:00:00") for sid in GV]


def test_dang_lam_thi_tinh_ca_sau_quang_dang_lam(db):
    tuan(db, W, {"NS01": [o(1, 20), o(1, 21), o(2, 8), o(2, 9)], "NS02": [o(1, 20)], "NS03": [o(1, 20)]})
    # 20:30 T3: cả ba đang làm. NS01 còn ca sáng T4; NS02, NS03 hết ca trong 14 ngày nên không có dòng.
    assert ke(db, dt.datetime(2026, 12, 15, 20, 30)) == [("NS01", "2026-12-16T08:00:00", "2026-12-16T10:00:00")]
    # giờ đang làm dở không tính là "kế tiếp"
    assert ke(db, dt.datetime(2026, 12, 15, 20, 0))[0][1] == "2026-12-16T08:00:00"


def test_ca_khuya_qua_nua_dem_tinh_theo_ngay_van_hanh(db):
    tuan(db, W, {sid: [o(1, 23), o(1, 0), o(1, 1)] for sid in GV})
    x = ke(db, dt.datetime(2026, 12, 15, 22, 10))
    assert x[0] == ("NS01", "2026-12-15T23:00:00", "2026-12-16T02:00:00")
    assert ke(db, dt.datetime(2026, 12, 16, 1, 0)) == []  # 01:00 sáng 16/12 vẫn thuộc ngày 15, đang làm, không có ca sau


def test_sang_tuan_sau_chua_chot_doc_lan_gui_khong_doc_nhap(db):
    tuan(db, W, {sid: [o(1, 20)] for sid in GV})
    w2 = W + dt.timedelta(days=7)
    tuan(db, w2, {sid: [o(0, 9)] for sid in GV}, chot=False, nhap={"NS01": [o(0, 8)]})
    x = ke(db, dt.datetime(2026, 12, 18, 12, 0))
    assert ("NS01", "2026-12-21T09:00:00", "2026-12-21T10:00:00") in x and len(x) == 3


def test_ngoai_14_ngay_thi_khong_co(db):
    tuan(db, W, {sid: [o(1, 8)] for sid in GV})
    luc = dt.datetime(2026, 12, 15, 10, 0)  # ngày vận hành 15/12; tìm 15/12 và 14 ngày sau = tới hết 29/12
    tuan(db, W + dt.timedelta(days=14), {"NS01": [o(1, 8)], "NS02": [o(2, 8)], "NS03": [o(2, 8)]})  # 29/12 T3, 30/12 T4
    assert ke(db, luc) == [("NS01", "2026-12-29T08:00:00", "2026-12-29T09:00:00")]


def test_co_ten_va_ngay_doc_hong_thi_bo_qua(db, monkeypatch):
    tuan(db, W, {sid: [o(1, 20)] for sid in GV})
    tuan(db, W + dt.timedelta(days=7), {sid: [o(0, 9)] for sid in GV})
    goc = ca_truc.gio_lam

    def hong(d, ngay, gvs):
        if ngay == dt.date(2026, 12, 15):
            raise ValueError("file sheet lỗi")
        return goc(d, ngay, gvs)
    monkeypatch.setattr(ca_truc, "gio_lam", hong)
    x = ca_truc.ca_ke(db, list(db.query(CM.Staff)), dt.datetime(2026, 12, 15, 9, 0))
    assert x[0] == {"id": "NS01", "ten": "GV giả NS01", "tu": "2026-12-21T09:00:00", "den": "2026-12-21T10:00:00"} and len(x) == 3


def test_chua_ai_gui_lich_thi_rong_va_giu_cac_truong_cu(db):
    r = tra_ca_truc(db, dt.datetime(2026, 12, 15, 9, 0))
    assert r["ke"] == [] and r["ds"] == [] and r["sap"] == [] and r["nguon"] == "trong"


def test_duong_can_khoa_va_tra_ke(db):
    app = FastAPI()
    app.include_router(ca_truc.router)
    app.dependency_overrides[get_db] = lambda: db
    c = TestClient(app)
    assert c.get("/api/tro-ly/ca-truc").status_code == 403
    r = c.get("/api/tro-ly/ca-truc", headers={"x-tro-ly-khoa": KHOA})
    assert r.status_code == 200 and set(r.json()) == {"nguon", "luc", "ds", "sap", "ke"}


def test_ke_kem_quyen_check_cho_yeu_cau_ngoai_gio(db):
    tuan(db, W, {"NS01": [o(2, 8)], "NS02": [o(2, 9)], "NS03": [o(2, 10)]})
    db.add(M.CaQuyen(staff_id="NS02", task="check", on=True))
    db.commit()
    ds = tra_ca_truc(db, dt.datetime(2026, 12, 15, 22, 0))["ke"]
    assert [(x["id"], x["quyenCheck"]) for x in ds] == [("NS01", False), ("NS02", True), ("NS03", False)]
