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
    assert da_qua(W, o(2, 9), dt.datetime(2026, 12, 16, 9, 20))  # ô đang chạy dở cũng là đã qua (thầy chốt Q8)
    assert not da_qua(W, o(2, 10), dt.datetime(2026, 12, 16, 9, 59))
    assert not da_qua(W, o(6, 2), dt.datetime(2026, 12, 21, 1, 59))


def test_gv_khong_xin_doi_gio_da_qua(may):
    c, db, _, _ = may
    r = c.post("/api/ca/xin-doi", json={"tuan": W.isoformat(), "bo": [o(2, 8)]})
    assert r.status_code == 409 and "đã qua" in r.json()["detail"]
    r = c.post("/api/ca/xin-doi", json={"tuan": W.isoformat(), "them": [o(1, 20)]})  # T3 đã qua
    assert r.status_code == 409
    assert db.get(M.CaReg, (W, "NS01")).yc is None
    r = c.post("/api/ca/xin-doi", json={"tuan": W.isoformat(), "bo": [o(2, 9)]})  # đang chạy dở (09:20): khoá (Q8)
    assert r.status_code == 409
    r = c.post("/api/ca/xin-doi", json={"tuan": W.isoformat(), "bo": [o(3, 0)], "them": [o(4, 20)]})
    assert r.status_code == 200 and r.json()["tuDuyet"]  # lượt 1: tự duyệt, lịch đổi ngay
    sel = db.get(M.CaReg, (W, "NS01")).sel
    assert o(3, 0) not in sel and o(4, 20) in sel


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


# ------------------------------------------------------------------ đếm lượt (thầy trả lời Q0–Q13, 19/12)
def gui(c, them=(), bo=(), ly=""):
    return c.post("/api/ca/xin-doi", json={"tuan": W.isoformat(), "them": list(them), "bo": list(bo), "ly": ly})


def luot(db):
    return [x.loai for x in db.query(M.CaLuot).order_by(M.CaLuot.id)]


def test_3_tu_duyet_3_cho_roi_het_luot(may):
    c, db, ai, _ = may
    for i, h in enumerate((20, 21, 22)):  # lượt 1–3: tự duyệt, lịch đổi ngay
        x = gui(c, them=[o(4, h)])
        assert x.status_code == 200 and x.json()["tuDuyet"], i
    r = db.get(M.CaReg, (W, "NS01"))
    assert {o(4, 20), o(4, 21), o(4, 22)} <= set(r.sel) and r.yc is None and r.yc_kq["ai"] == "Tự duyệt"
    assert c.get("/api/ca/tuan", params={"tuan": W.isoformat()}).json()["luot"]["da"] == 3
    x = gui(c, them=[o(5, 20)])  # lượt 4: chờ
    assert x.status_code == 200 and not x.json()["tuDuyet"]
    r = db.get(M.CaReg, (W, "NS01"))
    assert o(5, 20) not in r.sel and r.yc["them"] == [o(5, 20)]
    # Sửa yêu cầu đang chờ: không tính thêm lượt
    assert gui(c, them=[o(5, 21)]).status_code == 200 and luot(db).count("cho") == 1
    ai["me"] = QL
    assert c.post("/api/ca/duyet-doi", json={"tuan": W.isoformat(), "sid": "NS01", "ok": False, "ly": "Thiếu người"}).status_code == 200
    ai["me"] = GV
    assert gui(c, them=[o(5, 22)]).status_code == 200  # lượt 5 (từ chối vẫn trừ, Q4)
    ai["me"] = QL
    assert c.post("/api/ca/duyet-doi", json={"tuan": W.isoformat(), "sid": "NS01", "ok": True}).status_code == 200
    ai["me"] = GV
    assert o(5, 22) in db.get(M.CaReg, (W, "NS01")).sel
    assert gui(c, them=[o(6, 20)]).status_code == 200  # lượt 6
    assert luot(db) == ["tu-duyet"] * 3 + ["tu-choi", "ql-duyet", "cho"]
    c.post("/api/ca/rut-doi", json={"tuan": W.isoformat()})  # Q5: rút không trừ ⇒ còn 1 lượt
    assert luot(db)[-1] == "rut" and gui(c, them=[o(6, 21)]).status_code == 200
    x = gui(c, them=[o(6, 22)])  # sửa yêu cầu đang chờ vẫn được
    assert x.status_code == 200
    ai["me"] = QL
    c.post("/api/ca/duyet-doi", json={"tuan": W.isoformat(), "sid": "NS01", "ok": True})
    ai["me"] = GV
    x = gui(c, them=[o(6, 23)])  # lượt 7: hết
    assert x.status_code == 409 and x.json()["detail"] == "Đã hết lượt đổi giờ của tuần này. Cần đổi thêm thì nhắn Quản lý duyệt thủ công."
    ch = [x.txt for x in db.query(M.CaChange).order_by(M.CaChange.id)]
    assert ch[0].startswith("Tự duyệt (lượt 1/6): thêm T6 18/12 · 20–21h")


def test_luot_tinh_theo_tuan_khong_cong_don(may):
    c, db, _, _ = may
    for h in (20, 21, 22):
        gui(c, them=[o(4, h)])
    w2 = W + dt.timedelta(days=7)
    db.add(M.CaWeek(start=w2, locked_at=dt.datetime(2026, 12, 20, 21), locked_by="QL"))
    db.add(M.CaReg(week=w2, staff_id="NS01", sel=[], status="gui", rieng={}, tang=[]))
    db.commit()
    x = c.post("/api/ca/xin-doi", json={"tuan": w2.isoformat(), "them": [o(0, 20)]})
    assert x.status_code == 200 and x.json()["tuDuyet"]  # tuần sau đếm lại từ đầu (Q6)


def test_toi_da_8_thay_doi_moi_lan(may):
    c, db, _, _ = may
    ks = [o(4, h) for h in (8, 9, 10, 11, 12, 13, 14, 15, 16)]
    x = gui(c, them=ks)
    assert x.status_code == 422 and "tối đa 8" in x.json()["detail"] and luot(db) == []
    assert gui(c, them=ks[:5], bo=[o(3, 0)] + [o(2, 10)]).status_code == 200  # 7 thay đổi, 2 ngày: được


def test_hoan_tac_tu_duyet_tra_luot(may):
    c, db, _, luc = may
    x = gui(c, them=[o(4, 20)], bo=[o(2, 10)])
    lid = x.json()["luot"]
    r = db.get(M.CaReg, (W, "NS01"))
    assert o(2, 10) not in r.sel and o(2, 10) not in r.tang  # giờ tăng ca bỏ thì mất dấu tăng ca
    assert c.post("/api/ca/hoan-tac-doi", json={"tuan": W.isoformat(), "luot": lid}).status_code == 200
    r = db.get(M.CaReg, (W, "NS01"))
    assert o(2, 10) in r.sel and o(2, 10) in r.tang and o(4, 20) not in r.sel and r.rieng[str(o(2, 9))] == 1.5
    assert luot(db) == ["hoan-tac"] and c.get("/api/ca/tuan", params={"tuan": W.isoformat()}).json()["luot"]["da"] == 0
    # quá giờ, hoặc đã đổi thêm sau đó: không hoàn tác được
    lid = gui(c, them=[o(4, 21)]).json()["luot"]
    x2 = gui(c, them=[o(4, 22)]).json()["luot"]
    assert c.post("/api/ca/hoan-tac-doi", json={"tuan": W.isoformat(), "luot": lid}).status_code == 409
    db.get(M.CaLuot, x2).at -= dt.timedelta(minutes=1)
    db.commit()
    assert c.post("/api/ca/hoan-tac-doi", json={"tuan": W.isoformat(), "luot": x2}).status_code == 409


def test_tu_duyet_lam_thieu_nguoi_van_duyet_ql_thay_canh_bao(may):
    c, db, ai, _ = may
    x = gui(c, bo=[o(3, 0)])  # Khuya cần 2, chỉ có 1 người ⇒ bỏ xong còn 0
    assert x.status_code == 200 and x.json()["tuDuyet"]
    assert db.query(M.CaLuot).one().thieu == [o(3, 0)]
    ai["me"] = QL
    t = c.get("/api/ca/tuan", params={"tuan": W.isoformat()}).json()
    assert t["thieuTuDuyet"] == [{"k": o(3, 0), "n": GV.name, "txt": "T5 17/12 · 0–1h", "co": 0, "can": 2}]
    assert t["luotGv"] == {GV.name: 1}


def test_ql_sua_va_vao_ca_som_khong_tinh_luot(may):
    c, db, ai, _ = may
    ai["me"] = QL
    c.post("/api/ca/ql-sua", json={"tuan": W.isoformat(), "sid": "NS01", "them": [o(4, 20)], "ly": "Làm bù có báo"})
    c.post("/api/ca/tang-ca", json={"tuan": W.isoformat(), "sid": "NS01", "k": o(5, 20), "len": 1})
    assert luot(db) == []


def test_xin_nghi_som(may):
    c, db, ai, luc = may  # T4 09:20, GV đang trong 9–10h, có tiếp 10–11h
    base = {"tuan": W.isoformat(), "ks": [o(2, 9), o(2, 10)]}
    assert c.post("/api/ca/xin-nghi-som", json=base).status_code == 422  # thiếu lý do
    assert c.post("/api/ca/xin-nghi-som", json={**base, "ks": [o(2, 10)], "ly": "Ốm"}).status_code == 409  # chưa tới giờ
    assert c.post("/api/ca/xin-nghi-som", json={**base, "ks": [o(2, 9), o(2, 11)], "ly": "Ốm"}).status_code == 400  # không có 11h
    assert c.post("/api/ca/xin-nghi-som", json={**base, "ly": "Sốt cao"}).status_code == 200
    assert c.post("/api/ca/xin-nghi-som", json={**base, "ly": "Sốt cao"}).status_code == 409  # đang có một lần chờ
    t = c.get("/api/ca/tuan", params={"tuan": W.isoformat()}).json()
    assert t["nghiSom"]["tt"] == "cho" and t["nghiSom"]["txt"] == "T4 16/12 · 9–11h" and t["luot"]["da"] == 0
    ai["me"] = QL
    ns = c.get("/api/ca/tuan", params={"tuan": W.isoformat()}).json()["nghiSomCho"]
    assert ns[0]["n"] == GV.name
    assert c.post("/api/ca/duyet-nghi-som", json={"tuan": W.isoformat(), "id": ns[0]["id"], "ok": True}).status_code == 200
    r = db.get(M.CaReg, (W, "NS01"))
    assert o(2, 9) not in r.sel and o(2, 10) not in r.sel and o(2, 10) not in r.tang and str(o(2, 9)) not in r.rieng
    assert luot(db) == [] and db.query(M.CaChange).one().txt == "Nghỉ sớm, QL giả đồng ý: bỏ T4 16/12 · 9–11h"


def test_yeu_cau_cu_chua_co_luot_thi_gui_la_sua_khong_tu_duyet(may):
    c, db, _, _ = may
    r = db.get(M.CaReg, (W, "NS01"))
    r.yc = {"them": [o(5, 20)], "bo": [], "ly": "cũ", "at": "2026-12-16T07:00"}
    db.commit()
    x = gui(c, them=[o(5, 21)])
    assert x.status_code == 200 and not x.json()["tuDuyet"]
    r = db.get(M.CaReg, (W, "NS01"))
    assert r.yc["them"] == [o(5, 21)] and o(5, 21) not in r.sel and luot(db) == ["cho"]


def test_hoan_tac_giu_gio_quan_ly_vua_them(may):
    """Uỷ ban lượt 33 (VƯỚNG): GV tự duyệt thêm CN 20h, Quản lý thêm CN 21h ngay sau, GV Hoàn tác ⇒ chỉ gỡ 20h, giữ 21h của Quản lý."""
    c, db, ai, _ = may
    lid = gui(c, them=[o(6, 20)]).json()["luot"]
    ai["me"] = QL
    assert c.post("/api/ca/ql-sua", json={"tuan": W.isoformat(), "sid": "NS01", "them": [o(6, 21)], "ly": "Bù người"}).status_code == 200
    ai["me"] = GV
    assert c.post("/api/ca/hoan-tac-doi", json={"tuan": W.isoformat(), "luot": lid}).status_code == 200
    r = db.get(M.CaReg, (W, "NS01"))
    assert o(6, 20) not in r.sel and o(6, 21) in r.sel
    assert o(2, 10) in r.tang and r.rieng[str(o(2, 9))] == 1.5  # ô khác giữ nguyên hệ số, tăng ca
    assert luot(db) == ["hoan-tac"]


def test_hoan_tac_chan_khi_quan_ly_sua_dung_o_do(may):
    c, db, ai, _ = may
    lid = gui(c, them=[o(6, 20)]).json()["luot"]
    ai["me"] = QL
    assert c.post("/api/ca/ql-sua", json={"tuan": W.isoformat(), "sid": "NS01", "bo": [o(6, 20)], "ly": "Đổi người"}).status_code == 200
    ai["me"] = GV
    x = c.post("/api/ca/hoan-tac-doi", json={"tuan": W.isoformat(), "luot": lid})
    assert x.status_code == 409 and x.json()["detail"] == "Quản lý vừa sửa lịch này, không hoàn tác được. Nhắn Quản lý nếu cần đổi lại."
    assert o(6, 20) not in db.get(M.CaReg, (W, "NS01")).sel and luot(db) == ["tu-duyet"]


def test_hoan_tac_chan_khi_quan_ly_them_lai_o_gv_vua_bo(may):
    c, db, ai, _ = may
    lid = gui(c, bo=[o(2, 10)]).json()["luot"]  # ô tăng ca, bỏ thì mất dấu tăng ca
    ai["me"] = QL
    assert c.post("/api/ca/ql-sua", json={"tuan": W.isoformat(), "sid": "NS01", "them": [o(2, 10)], "ly": "Giữ lại"}).status_code == 200
    ai["me"] = GV
    x = c.post("/api/ca/hoan-tac-doi", json={"tuan": W.isoformat(), "luot": lid})
    assert x.status_code == 409 and "Quản lý vừa sửa" in x.json()["detail"]


def test_duyet_nghi_som_bao_gio_thieu_nguoi(may):
    """ĐẸP lượt 33 (BÍ THƯ 19/12): Quản lý thấy giờ nào dưới mức người trực nếu đồng ý nghỉ sớm. Chỉ báo, vẫn đồng ý được."""
    c, db, ai, _ = may
    for sid, ks in (("NS02", [o(2, 9), o(2, 10)]), ("NS03", [o(2, 9)])):
        db.add(CM.Staff(id=sid, name="GV giả " + sid, role="gv", shift_role="gv", login_code_hash="h" + sid, active=True))
        db.add(M.CaReg(week=W, staff_id=sid, sel=ks, sel_gui=ks, status="gui"))
    db.commit()
    assert c.post("/api/ca/xin-nghi-som", json={"tuan": W.isoformat(), "ks": [o(2, 9), o(2, 10)], "ly": "Sốt cao"}).status_code == 200
    ai["me"] = QL
    ns = c.get("/api/ca/tuan", params={"tuan": W.isoformat()}).json()["nghiSomCho"][0]
    assert ns["thieu"] == [{"k": o(2, 10), "txt": "T4 16/12 · 10–11h", "con": 1, "can": 2}]  # 9h còn 2/2: đủ, không báo
    assert c.post("/api/ca/duyet-nghi-som", json={"tuan": W.isoformat(), "id": ns["id"], "ok": True}).status_code == 200
    assert o(2, 10) not in db.get(M.CaReg, (W, "NS01")).sel
