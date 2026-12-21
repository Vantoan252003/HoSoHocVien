"""BÍ THƯ chốt 20/12 (lời thầy: luật đổi giờ hiện ở dấu "?", Quản lý sửa được, xác nhận thì mô tả đổi theo).
5 luật Quản lý sửa: tự duyệt, tổng lần, giờ mỗi lần, giờ hạn gửi, số người cần mỗi ca. Áp ngay, không hồi tố. Hoàn tác 10 giây.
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
from app.dang_ky_ca import luat_sua as LS
from app.dang_ky_ca import models as M
from app.dang_ky_ca.luat import HET_LUOT, SLOTS, key
from app.ho_so.chuyen import HoSoCaiDat

W = dt.date(2026, 12, 14)  # T2
GV = Me("NS01", "GV giả NS01", None, "gv")
QL = Me("NS09", "QL giả", None, "ql")
QL2 = Me("NS08", "QL giả 2", None, "ql")
MAC = {"tuDuyet": 3, "toiDa": 6, "moiLan": 8, "hanGio": 20, "can": [2, 2, 3, 3, 2]}


def o(thu, h):
    return key(thu, next(i for i, x in enumerate(SLOTS) if x["h"] == h))


@pytest.fixture()
def may(monkeypatch):
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    db = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    for m in (GV, QL, QL2):
        db.add(CM.Staff(id=m.id, name=m.name, role=m.ca_role, shift_role=m.ca_role, login_code_hash="x" + m.id, active=True))
    db.add(M.CaWeek(start=W, locked_at=dt.datetime(2026, 12, 13, 21), locked_by="QL giả · NS09"))
    s = [o(4, h) for h in (8, 9, 10, 11)]
    db.add(M.CaReg(week=W, staff_id="NS01", sel=s, sel_gui=s, status="gui", rieng={}, tang=[]))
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


def sua(c, ai, me=QL, **kw):
    ai["me"] = me
    r = c.post("/api/ca/luat/sua", json={**MAC, **kw})
    ai["me"] = GV
    return r


def test_mac_dinh_dung_nhu_hien_nay_va_cau_mau_da_duyet(may):
    c, _, ai, _ = may
    assert LS.MAC_DINH == MAC
    r = c.get("/api/ca/luat").json()
    assert r["luat"] == MAC and r["sua"] is False and "lichSu" not in r  # GV chỉ xem
    assert r["moTa"]["doiGio"] == ("Mỗi tuần xin đổi giờ được 6 lần. 3 lần đầu web tự duyệt, lịch đổi ngay. Lần 4–6 chờ Quản lý duyệt. "
                                   "Mỗi lần thêm hoặc bỏ tối đa 8 giờ. Bị từ chối vẫn tính lượt, tự rút thì không. "
                                   "Giờ đã qua hoặc đang chạy không xin đổi được.")
    assert r["moTa"]["han"] == "Gửi lịch tuần sau trước 20:00 Chủ Nhật. Gửi sau giờ này vẫn được nhưng ghi là gửi trễ."
    assert r["moTa"]["can"] == "Ca Sáng, Trưa, Khuya cần 2 người mỗi giờ. Ca Chiều, Tối cần 3 người."
    assert "30 giờ" in r["moTa"]["heSo"] and "6 tiếng" in r["moTa"]["vaoSom"] and "45 phút" in r["moTa"]["vaoSom"]
    ai["me"] = QL
    r = c.get("/api/ca/luat").json()
    assert r["sua"] is True and r["lichSu"] == [] and r["gioiHan"]["can"] == [1, 10]


def test_cau_doi_gio_cac_truong_hop_bien():
    assert LS.cau_doi_gio({**MAC, "tuDuyet": 0}).startswith("Mỗi tuần xin đổi giờ được 6 lần. Lần nào cũng chờ Quản lý duyệt.")
    assert "Web tự duyệt cả 6 lần" in LS.cau_doi_gio({**MAC, "tuDuyet": 6})
    assert "Bị từ chối" not in LS.cau_doi_gio({**MAC, "tuDuyet": 6})  # không còn lần nào chờ duyệt
    assert "Lần đầu web tự duyệt, lịch đổi ngay. Lần 2 chờ Quản lý duyệt." in LS.cau_doi_gio({**MAC, "tuDuyet": 1, "toiDa": 2})
    assert LS.cau_doi_gio({**MAC, "tuDuyet": 0, "toiDa": 0}).startswith("Không xin đổi giờ trên web được.")
    assert LS.cau_can({**MAC, "can": [2, 2, 2, 2, 2]}) == "Mỗi giờ cần 2 người, ở mọi ca."
    assert LS.cau_can({**MAC, "can": [1, 2, 3, 4, 5]}).startswith("Ca Sáng cần 1 người mỗi giờ. Ca Trưa cần 2 người.")


def test_chi_quan_ly_sua_va_kiem_gia_tri(may):
    c, db, ai, _ = may
    assert sua(c, ai, me=GV, tuDuyet=1).status_code == 403
    for kw in ({"can": [0, 2, 3, 3, 2]}, {"can": [2, 2, 3, 3, 11]}, {"can": [2, 2, 3, 3]}, {"can": [2, None, 3, 3, 2]},
               {"tuDuyet": 7}, {"toiDa": 21}, {"moiLan": 0}, {"hanGio": 24}, {"hanGio": None}):
        assert sua(c, ai, **kw).status_code == 422, kw
    assert db.get(HoSoCaiDat, LS.KHOA) is None
    assert sua(c, ai).json() == {"ok": True, "doi": []}  # không đổi gì: không lưu, không ghi nhật ký
    assert db.query(CM.AuditLog).filter_by(action=LS.VIEC).count() == 0


def test_sua_ap_ngay_cau_doi_theo_lich_su_va_nhat_ky(may):
    c, db, ai, _ = may
    r = sua(c, ai, tuDuyet=1, toiDa=2, can=[1, 2, 3, 3, 2])
    assert r.json()["doi"] == ["Số lần web tự duyệt mỗi tuần: 3 → 1", "Tổng số lần xin đổi giờ mỗi tuần: 6 → 2", "Người cần Ca Sáng: 2 → 1"]
    x = c.get("/api/ca/luat").json()
    assert x["luat"]["toiDa"] == 2 and "Lần 2 chờ Quản lý duyệt" in x["moTa"]["doiGio"]
    t = c.get("/api/ca/tuan", params={"tuan": W.isoformat()}).json()
    assert t["luot"] == {"da": 0, "tuDuyet": 1, "toiDa": 2, "moiLan": 8} and t["luat"]["can"] == [1, 2, 3, 3, 2]
    assert t["luat"]["moTa"]["doiGio"] == x["moTa"]["doiGio"]
    assert c.post("/api/ca/xin-doi", json={"tuan": W.isoformat(), "bo": [o(4, 11)]}).json()["tuDuyet"] is True
    assert c.post("/api/ca/xin-doi", json={"tuan": W.isoformat(), "bo": [o(4, 10)]}).json()["tuDuyet"] is False  # lần 2/2: chờ duyệt
    ai["me"] = QL
    ls = c.get("/api/ca/luat").json()["lichSu"]
    assert len(ls) == 1 and ls[0]["ai"] == "QL giả" and ls[0]["viec"].startswith("Sửa luật Đăng ký ca: Số lần web tự duyệt mỗi tuần: 3 → 1")
    assert any(v["viec"].startswith("Sửa luật Đăng ký ca") for v in c.get("/api/ca/nhat-ky").json())
    assert any("lượt 2/2, chờ Quản lý duyệt" in v["viec"] for v in c.get("/api/ca/nhat-ky").json())


def test_khong_hoi_to_luot_da_dung_van_tinh(may):
    c, db, ai, _ = may
    assert c.post("/api/ca/xin-doi", json={"tuan": W.isoformat(), "bo": [o(4, 11)]}).json()["tuDuyet"] is True
    sua(c, ai, tuDuyet=1, toiDa=1)
    r = c.post("/api/ca/xin-doi", json={"tuan": W.isoformat(), "bo": [o(4, 10)]})
    assert r.status_code == 409 and r.json()["detail"] == HET_LUOT
    assert o(4, 11) not in db.get(M.CaReg, (W, "NS01")).sel  # lần đã tự duyệt giữ nguyên


def test_moi_lan_va_gio_han_doc_tu_luat_dang_ap(may):
    c, _, ai, _ = may
    sua(c, ai, moiLan=1, hanGio=18)
    r = c.post("/api/ca/xin-doi", json={"tuan": W.isoformat(), "bo": [o(4, 10), o(4, 11)]})
    assert r.status_code == 422 and "tối đa 1 thay đổi" in r.json()["detail"]
    t = c.get("/api/ca/tuan").json()  # tuần đang nhận đăng ký: 21/12, hạn CN 20/12
    assert t["hanTxt"] == "18:00 Chủ Nhật 20/12" and t["han"] == "2026-12-20T18:00:00"


def test_hoan_tac_chi_nguoi_vua_sua_trong_thoi_gian(may, monkeypatch):
    c, db, ai, _ = may
    sua(c, ai, tuDuyet=2)
    ai["me"] = QL2
    assert c.post("/api/ca/luat/hoan-tac", json={}).status_code == 409
    ai["me"] = QL
    assert c.post("/api/ca/luat/hoan-tac", json={}).status_code == 200
    assert c.get("/api/ca/luat").json()["luat"] == MAC
    assert c.post("/api/ca/luat/hoan-tac", json={}).status_code == 409  # hoàn tác rồi thì thôi
    ls = c.get("/api/ca/luat").json()["lichSu"]
    assert [x["viec"].split(":")[0] for x in ls] == ["Hoàn tác sửa luật Đăng ký ca", "Sửa luật Đăng ký ca"]
    sua(c, ai, tuDuyet=2)
    monkeypatch.setattr(LS, "HOAN_TAC", dt.timedelta(seconds=-1))
    ai["me"] = QL
    assert c.post("/api/ca/luat/hoan-tac", json={}).status_code == 409


def test_xem_truoc_khong_luu_va_canh_bao_han_da_qua(may):
    c, db, ai, luc = may
    ai["me"] = QL
    r = c.post("/api/ca/luat/xem-truoc", json={**MAC, "tuDuyet": 2}).json()
    assert "2 lần đầu web tự duyệt" in r["moTa"]["doiGio"] and r["doi"] == ["Số lần web tự duyệt mỗi tuần: 3 → 2"] and r["canhBao"] == []
    assert db.get(HoSoCaiDat, LS.KHOA) is None
    luc["t"] = dt.datetime(2026, 12, 20, 19, 30)  # CN 19:30, hạn cũ 20:00 chưa qua
    r = c.post("/api/ca/luat/xem-truoc", json={**MAC, "hanGio": 19}).json()
    assert r["canhBao"] == ["Hạn gửi lịch tuần 21/12 – 27/12 sẽ là 19:00 Chủ Nhật 20/12, đã qua. GV gửi từ giờ sẽ bị ghi là gửi trễ."]
    assert sua(c, ai, hanGio=19).status_code == 200  # chỉ cảnh báo, không chặn (BÍ THƯ 20/12 d)
    ai["me"] = GV
    assert c.post("/api/ca/luat/xem-truoc", json=MAC).status_code == 403


def test_dong_luu_hong_thi_dung_mac_dinh(may):
    c, db, _, _ = may
    db.add(HoSoCaiDat(key=LS.KHOA, value={"luat": {"tuDuyet": "ba"}}))
    db.commit()
    assert c.get("/api/ca/luat").json()["luat"] == MAC
