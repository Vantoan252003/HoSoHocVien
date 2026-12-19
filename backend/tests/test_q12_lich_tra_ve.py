"""Q12 (19/12, thầy: "bot sẽ khai tử"; nay Checklist ca GV gọi): đọc lịch ở web (/api/tro-ly/lich-tuan) và báo bài đã trả về (/api/tro-ly/tra-ve).
Web chỉ hiện bài trả về (Độ phủ, Đổi giờ, trang GV), không có nút giao. Tên giả, SQLite trong bộ nhớ."""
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
from app.core.deps import Me, current_staff, today
from app.core.ngay import d2n
from app.dang_ky_ca import api, ca_truc
from app.dang_ky_ca import models as M
from app.dang_ky_ca.luat import SLOTS, key

W = dt.date(2026, 12, 14)  # T2
K = {"x-tro-ly-khoa": "khoa-gia"}


def o(thu, h):
    return key(thu, next(i for i, x in enumerate(SLOTS) if x["h"] == h))


@pytest.fixture()
def may(monkeypatch):
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    db = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    for i, t, tat in (("NS01", "GV Một", "Một"), ("NS02", "GV Hai", "Hai"), ("NS03", "GV Ba", None)):
        db.add(CM.Staff(id=i, name=t, short_name=tat, role="gv", shift_role="gv", login_code_hash="h" + i, active=True, sort=int(i[2:])))
    db.add(CM.Staff(id="NS09", name="QL giả", role="ql", shift_role="ql", login_code_hash="q", active=True, sort=9))
    db.add(M.CaWeek(start=W, locked_at=dt.datetime(2026, 12, 13, 21), locked_by="QL giả · NS09"))
    # Tuần đã chốt: đọc `sel` (lịch chính thức, đã gồm đổi giờ được duyệt và nghỉ sớm). sel_gui là lần gửi cũ, không được đọc.
    db.add(M.CaReg(week=W, staff_id="NS01", sel=[o(2, 19), o(2, 20), o(2, 0)], sel_gui=[o(2, 8)], status="gui"))
    db.add(M.CaReg(week=W, staff_id="NS02", sel=[o(2, 9)], sel_gui=[o(2, 9)], status="gui"))
    db.add(M.CaReg(week=W, staff_id="NS03", sel=[o(3, 14)], sel_gui=[o(3, 14)], status="gui"))
    db.add(M.CaCheck(week=W, k=o(2, 20), staff_id="NS01"))
    db.commit()
    monkeypatch.setattr(auth, "khoa_tro_ly", lambda: "khoa-gia")
    monkeypatch.setattr(auth, "_client", lambda req: "127.0.0.1")
    app = FastAPI()
    app.include_router(api.router)
    app.include_router(ca_truc.router)
    ai = {"me": Me("NS09", "QL giả", "ql", "ql")}
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_staff] = lambda: ai["me"]
    app.dependency_overrides[today] = lambda: d2n(dt.date(2026, 12, 16))
    monkeypatch.setattr(api, "bay_gio", lambda: dt.datetime(2026, 12, 16, 10))
    yield TestClient(app), db, ai
    db.close()


def test_lich_tuan_dung_dang_lich_tro_ly(may):
    c, _, _ = may
    assert c.get("/api/tro-ly/lich-tuan?tu=2026-12-16&ngay=2").status_code == 403  # thiếu khoá
    r = c.get("/api/tro-ly/lich-tuan?tu=2026-12-16&ngay=2", headers=K).json()
    t4 = r["lich"]["2026-12-16"]
    assert t4["gio"] == {"Một": [19, 20, 24], "Hai": [9]}  # 0–1h sáng T5 ghi 24 như sheet; tên tắt như sheet
    assert t4["check"] == {"20": "Một"} and t4["nguon"] == "web"
    assert r["lich"]["2026-12-17"]["gio"] == {"GV Ba": [14]}  # chưa có tên tắt thì dùng tên web
    assert {"id": "NS01", "ten": "GV Một", "tat": "Một"} in r["gv"]
    assert c.get("/api/tro-ly/lich-tuan?tu=16-12", headers=K).status_code == 422


def test_tra_ve_luu_va_hien(may):
    c, db, ai = may
    x = {"ma": "v1@1765850400000", "gv": "Một", "hv": "HV giả", "cid": "c1", "page": "lon", "lyDo": "hết ca",
         "giaoLuc": "2026-12-16T02:00:00Z", "traLuc": "2026-12-16T03:00:00Z"}
    assert c.post("/api/tro-ly/tra-ve", json={"ds": [x]}).status_code == 403
    r = c.post("/api/tro-ly/tra-ve", json={"ds": [x, {**x, "ma": "v2", "gv": "Ai lạ"}]}, headers=K).json()
    assert r["nhan"] == 2 and r["luu"] == 2 and r["khongRo"] == [{"ma": "v2", "loi": "không biết GV 'Ai lạ'"}]
    # Gửi lại cùng mã: cập nhật người nhận, không thêm dòng
    c.post("/api/tro-ly/tra-ve", json={"ds": [{**x, "giaoLai": "GV Hai", "giaoLaiLuc": 1765854000000}]}, headers=K)
    assert db.query(M.CaTraVe).count() == 2
    ql = c.get(f"/api/ca/tuan?tuan={W}").json()["traVe"]
    mot = next(t for t in ql if t["hv"] == "HV giả" and t["n"] == "GV Một")
    assert mot["giaoLai"] == "GV Hai" and mot["tra"] == "2026-12-16T10:00" and mot["lyDo"] == "hết ca"
    ai["me"] = Me("NS02", "GV Hai", "gv", "gv")
    assert c.get(f"/api/ca/tuan?tuan={W}").json()["traVe"] == []  # GV chỉ thấy bài của mình bị trả
    ai["me"] = Me("NS01", "GV Một", "gv", "gv")
    assert [t["hv"] for t in c.get(f"/api/ca/tuan?tuan={W}").json()["traVe"]] == ["HV giả"]
    # ĐẸP lượt 35: trang mở sẵn tuần sau vẫn thấy bài trả về tuần này
    assert [t["hv"] for t in c.get(f"/api/ca/tuan?tuan={W + dt.timedelta(days=7)}").json()["traVe"]] == ["HV giả"]
    ai["me"] = Me("NS09", "QL giả", "ql", "ql")
    assert any(t["hv"] == "HV giả" for t in c.get(f"/api/ca/tuan?tuan={W + dt.timedelta(days=7)}").json()["traVe"])


def test_tra_ve_sai_dang(may):
    c, _, _ = may
    assert c.post("/api/tro-ly/tra-ve", json={"ds": [{"ma": "a", "gv": "Một", "traLuc": "hôm qua"}]}, headers=K).json()["khongRo"][0]["loi"] == "mốc giờ sai dạng"
    assert c.post("/api/tro-ly/tra-ve", json={"ds": [{"ma": str(i), "gv": "Một"} for i in range(201)]}, headers=K).status_code == 422


def test_tra_ve_hai_dong_cung_ma_mot_lan_gop_lai(may):
    """Uỷ ban lượt 37: Checklist gửi "trả về" và "giao lại" cùng mã trong một lần ⇒ một dòng, không 500."""
    c, db, _ = may
    x = {"ma": "trung@1", "gv": "Một", "hv": "HV giả", "lyDo": "hết ca", "traLuc": "2026-12-16T03:00:00Z"}
    r = c.post("/api/tro-ly/tra-ve", json={"ds": [x, {**x, "giaoLai": "GV Hai", "giaoLaiLuc": "2026-12-16T03:05:00Z"}]}, headers=K)
    assert r.status_code == 200 and r.json()["khongRo"] == []
    assert r.json()["nhan"] == 2 and r.json()["luu"] == 1  # Uỷ ban ĐẸP: nhan = dòng gửi đã nhận, luu = dòng thật sau khi gộp
    ds = db.query(M.CaTraVe).filter(M.CaTraVe.ma == "trung@1").all()
    assert len(ds) == 1 and ds[0].giao_lai == "GV Hai"
    # Dòng sau không có giaoLai thì giữ người nhận của dòng trước; gửi lại lần nữa vẫn một dòng
    c.post("/api/tro-ly/tra-ve", json={"ds": [{**x, "giaoLai": "GV Hai"}, {**x, "lyDo": "đổi giờ"}]}, headers=K)
    ds = db.query(M.CaTraVe).filter(M.CaTraVe.ma == "trung@1").all()
    assert len(ds) == 1 and ds[0].giao_lai == "GV Hai" and ds[0].ly_do == "đổi giờ"


def test_tra_ve_dong_sai_dang_vao_khong_ro_cac_dong_khac_van_ghi(may):
    """SGD 19/12: dòng sai dạng không làm hỏng cả lô (200 + khongRo); giaoLaiLuc trước traLuc là giờ thật, không chặn."""
    c, db, _ = may
    tot = {"ma": "tot@1", "gv": "Một", "hv": "HV giả", "traLuc": "2026-12-16T03:00:00Z", "giaoLai": "GV Hai", "giaoLaiLuc": "2026-12-16T02:55:00Z"}
    r = c.post("/api/tro-ly/tra-ve", json={"ds": [{"ma": "x1", "hv": "thiếu gv"}, {"ma": "x2", "gv": "Một", "hv": 5}, "rác", {"gv": "Một", "ma": " "}, tot]}, headers=K)
    assert r.status_code == 200
    assert r.json()["nhan"] == 1 and r.json()["khongRo"] == [
        {"ma": "x1", "loi": "dòng sai dạng"}, {"ma": "x2", "loi": "dòng sai dạng"}, {"ma": "", "loi": "dòng sai dạng"}, {"ma": "", "loi": "thiếu mã"}]
    d = db.query(M.CaTraVe).filter(M.CaTraVe.ma == "tot@1").one()
    assert d.giao_lai == "GV Hai" and d.giao_lai_luc < d.tra_luc
