"""14/12: cửa bảo lưu cho khung Trợ lý: đúng khoá, đúng người, chỉ bảo lưu, cùng luật với web.

Tên, Gmail, mã khoá đều là giả; SQLite trong bộ nhớ. Chạy: .venv/bin/python -m pytest tests/test_bao_luu_tro_ly.py
"""
import datetime as dt

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models_all  # noqa: F401
from app.core import auth
from app.core import models as CM
from app.core.db import Base, get_db
from app.ho_so import bao_luu_tro_ly, deps, nap_sheet, tro_ly, views, write
from app.ho_so import models as M
from app.ho_so.engine import World
from app.ho_so.rules import d2n, iso

NOW = dt.datetime(2026, 12, 14, 8, 0)
T = d2n(NOW.date())
KHOA = "k" * 64


def hv(ma, gmail, sd, bl=(), goi="20W"):
    return [ma, "HV giả " + ma, gmail, goi, "NLCB GRADE 1", "Đăng ký", sd, sd, None, [], [list(b) for b in bl], None, None, None, "", "", 10, None, "", "", "", ""]


@pytest.fixture()
def may(monkeypatch):
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    db = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    for i, r in (("NS01", "gv"), ("NS02", "cskh"), ("NS03", "sales"), ("NS04", "ql"), ("NS06", None)):
        db.add(CM.Staff(id=i, name="Giả " + i, role=r, shift_role="gv", login_code_hash=i, active=True))
    db.add(CM.Staff(id="NS05", name="Nghỉ việc", role="gv", login_code_hash="NS05", active=False))
    D = {"ngay": T, "maMax": 99, "gop": [], "pk": {},
         "hv": [hv("A00001", "mot@example.com", T - 300), hv("A00002", "mot@example.com", T - 20, [(T - 3, T + 20)]), hv("A00003", "ba@example.com", T - 10, goi="12W")]}
    nap_sheet.nap_moi(db, D, None, "gia.html", NOW)
    db.commit()
    monkeypatch.setattr(auth, "khoa_tro_ly", lambda: KHOA)
    monkeypatch.setattr(auth, "_client", lambda req: "127.0.0.1")
    monkeypatch.setattr(tro_ly, "bao_luu_doi", lambda *a: True)
    app = FastAPI()
    app.include_router(write.router)
    app.include_router(bao_luu_tro_ly.router)
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[deps.world] = lambda: World(db, 1)
    app.dependency_overrides[deps.today] = lambda: T
    yield TestClient(app), db
    db.close()


def h(nguoi="NS01", khoa=KHOA):
    return {"x-tro-ly-khoa": khoa, "x-tro-ly-nguoi": nguoi}


@pytest.mark.parametrize("dau,ma", [(h("NS01"), 200), (h("NS02"), 200), (h("NS04"), 200), (h("NS03"), 403), (h("NS05"), 403), (h("NS06"), 403), (h(""), 403), (h("NS01", "sai"), 403), ({}, 403)])
def test_dung_khoa_dung_nguoi(may, dau, ma):
    assert may[0].get("/api/tro-ly/bao-luu/A00002", headers=dau).status_code == ma
    assert may[0].post("/api/tro-ly/bao-luu/ho-so/999/kiem", headers=dau, json={}).status_code == (404 if ma == 200 else 403)


def test_may_khac_thi_403(may, monkeypatch):
    monkeypatch.setattr(auth, "_client", lambda req: "192.168.1.5")
    assert may[0].get("/api/tro-ly/bao-luu/A00002", headers=h()).status_code == 403


def test_khoa_tro_ly_khong_mo_duong_nao_khac(may):
    c, db = may
    eid = db.scalar(select(M.Enrollment.id).where(M.Enrollment.code == "A00002"))
    assert c.post(f"/api/enrollments/{eid}/gmail", headers=h(), json={"new": "x@example.com", "reason": "x"}).status_code == 401
    assert c.post(f"/api/enrollments/{eid}/reservations", headers=h(), json={}).status_code == 401
    assert c.get("/api/bao-luu/A00002", headers=h()).status_code == 401  # đường của web cần phiên đăng nhập web


def test_tra_nhanh(may, monkeypatch):
    c, db = may
    r = c.get("/api/tro-ly/bao-luu/A00002", headers=h()).json()
    assert (r["ma"], r["daDung"], r["toiDa"], r["toiThieu"], r["chan"], r["guiBai"]) == ("A00002", 23, 90, 7, None, None)
    assert [(x["s"], x["e"], x["ngay"], x["trangThai"], x["choDuyet"]) for x in r["dot"]] == [(iso(T - 3), iso(T + 20), 23, "Đang bảo lưu", False)]
    r1 = c.get("/api/tro-ly/bao-luu/A00001", headers=h()).json()  # mã cũ đã hết hạn ⇒ khoá đang chạy của cùng người
    assert (r1["maHoi"], r1["ma"], r1["id"]) == ("A00001", "A00002", r["id"])
    assert "Gói 12W" in c.get("/api/tro-ly/bao-luu/A00003", headers=h()).json()["chan"]
    assert c.get("/api/tro-ly/bao-luu/A09999", headers=h()).status_code == 404
    for huy, nen in ((True, "huy"), (False, "ket-thuc")):
        monkeypatch.setattr(views, "gui_bai_khi_bao_luu", lambda w, T, huy=huy: [{"resId": r["dot"][0]["id"], "sent": iso(T), "after": 3, "cancel": huy}])
        assert c.get("/api/tro-ly/bao-luu/A00002", headers=h()).json()["guiBai"] == {"dotId": r["dot"][0]["id"], "ngayGui": iso(T), "sau": 3, "nen": nen}


def test_theo_hoi_thoai(may, monkeypatch):
    c, _ = may
    de = lambda ma: {"conv": "1_2", "enrollment": {"id": ma}}  # noqa: E731
    ids = {m: c.get("/api/tro-ly/bao-luu/" + m, headers=h()).json()["id"] for m in ("A00002", "A00003")}
    monkeypatch.setattr(views, "suggestions", lambda db, w, T: {"xin": [de(ids["A00002"]), de(ids["A00003"])], "xong": [], "dangGui": [de(ids["A00003"])], "khac": 1})
    r = c.post("/api/tro-ly/bao-luu/hoi-thoai", headers=h(), json={"conv": "1_2", "ma": ["A00001"]})
    b = r.json()
    assert [x["ma"] for x in b["khoa"]] == ["A00002", "A00001"] and b["khoa"][0]["daDung"] == 23  # mọi khoá của đúng người đó
    assert [x["enrollment"]["id"] for x in b["xin"]] == [ids["A00002"]] and b["xong"] == b["dangGui"] == [] and "khac" not in b
    assert "example.com" not in r.text
    assert c.post("/api/tro-ly/bao-luu/hoi-thoai", headers=h("NS03"), json={"conv": "1_2"}).status_code == 403


def test_chot_sua_xoa_dung_nguoi_dung_luat(may):
    c, db = may
    eid = c.get("/api/tro-ly/bao-luu/A00002", headers=h()).json()["id"]
    assert c.post(f"/api/tro-ly/bao-luu/ho-so/{eid}/chot", headers=h(), json={"s": iso(T + 30), "e": iso(T + 33)}).status_code == 422  # dưới 7 ngày
    than = {"s": iso(T + 30), "e": iso(T + 40)}
    assert c.post(f"/api/tro-ly/bao-luu/ho-so/{eid}/kiem", headers=h(), json=than).json()["days"] == 10
    r = c.post(f"/api/tro-ly/bao-luu/ho-so/{eid}/chot", headers=h(), json=than).json()
    assert r["ok"] and not r["pending"] and r["nhacTag"] is None
    assert c.post(f"/api/tro-ly/bao-luu/ho-so/{eid}/chot", headers=h(), json=than).json()["id"] == r["id"]
    assert c.post(f"/api/tro-ly/bao-luu/dot/{r['id']}/kiem-sua", headers=h(), json={"s": iso(T + 30), "e": iso(T + 45)}).json()["days"] == 15
    assert c.post(f"/api/tro-ly/bao-luu/dot/{r['id']}/sua", headers=h("NS02"), json={"s": iso(T + 30), "e": iso(T + 45), "reason": "lý do giả"}).json()["ok"]
    assert c.post(f"/api/tro-ly/bao-luu/dot/{r['id']}/xoa", headers=h("NS02"), json={"reason": "lý do giả"}).json()["ok"]
    a = [(x.actor, x.action) for x in db.scalars(select(CM.AuditLog).where(CM.AuditLog.enrollment_code == "A00002").order_by(CM.AuditLog.id))]
    assert a == [("Giả NS01 · NS01", "reservation"), ("Giả NS02 · NS02", "reservation-edit"), ("Giả NS02 · NS02", "reservation-delete")]


def test_moi_dot_co_ten_nguoi_luu(may, monkeypatch):
    """15/12 TRUNG ƯƠNG: Hoàn tác không huỷ nhầm đợt người khác; khung cần biết đợt do ai lưu (requested_by)."""
    c, db = may
    eid = c.get("/api/tro-ly/bao-luu/A00002", headers=h()).json()["id"]
    r = c.post(f"/api/tro-ly/bao-luu/ho-so/{eid}/chot", headers=h(), json={"s": iso(T + 30), "e": iso(T + 40)}).json()
    dot = {x["id"]: x for x in c.get("/api/tro-ly/bao-luu/A00002", headers=h("NS02")).json()["dot"]}
    assert dot[r["id"]]["nguoi"] == db.get(M.Reservation, r["id"]).requested_by and "NS01" in dot[r["id"]]["nguoi"]
    assert all(isinstance(x["nguoi"], str) for x in dot.values())  # đợt nạp từ sheet không có người thì là chuỗi rỗng
    monkeypatch.setattr(views, "suggestions", lambda db, w, T: {"xin": [], "xong": [], "dangGui": []})
    hoi = c.post("/api/tro-ly/bao-luu/hoi-thoai", headers=h(), json={"conv": "", "ma": ["A00002"]}).json()
    assert {x["id"]: x["nguoi"] for k in hoi["khoa"] for x in k["dot"]} == {i: x["nguoi"] for i, x in dot.items()}


def test_ket_qua_duyet_va_tu_choi_cho_tro_ly(may, monkeypatch):
    """15/12 Uỷ ban đợt 4 mục 7: GV gửi bảo lưu vượt 90 ngày phải biết kết quả. Duyệt: đợt có người duyệt, ngày duyệt.
    Từ chối: đợt vẫn bị xoá như cũ (không đếm ngày), kết quả nằm ở tuChoi 30 ngày, mới nhất trước."""
    from app.core.deps import Me

    c, db = may
    QL = Me("NS04", "Giả NS04", "ql")
    monkeypatch.setattr(views, "suggestions", lambda db, w, T: {"xin": [], "xong": [], "dangGui": []})
    eid = c.get("/api/tro-ly/bao-luu/A00002", headers=h()).json()["id"]
    a = c.post(f"/api/tro-ly/bao-luu/ho-so/{eid}/chot", headers=h(), json={"s": iso(T + 30), "e": iso(T + 110), "reason": "ốm dài ngày (giả)"}).json()
    assert a.get("pending"), a
    k = c.get("/api/tro-ly/bao-luu/A00002", headers=h()).json()
    dot = {x["id"]: x for x in k["dot"]}
    assert dot[a["id"]]["guiNgay"] == iso(T) and dot[a["id"]]["duyetBoi"] == "" and dot[a["id"]]["duyetNgay"] == "" and k["tuChoi"] == []
    write.reject_res(a["id"], write.ReasonIn(reason="quá dài, xin lại 60 ngày"), db, QL, World(db, 1), T)
    assert db.get(M.Reservation, a["id"]) is None  # đợt vẫn bị xoá: không đếm vào ngày bảo lưu, hạn khoá
    b = c.post(f"/api/tro-ly/bao-luu/ho-so/{eid}/chot", headers=h("NS02"), json={"s": iso(T + 30), "e": iso(T + 100), "reason": "ốm dài ngày (giả)"}).json()
    write.reject_res(b["id"], write.ReasonIn(reason="lần hai"), db, QL, World(db, 1), T + 2)
    k = c.post("/api/tro-ly/bao-luu/hoi-thoai", headers=h(), json={"conv": "", "ma": ["A00002"]}).json()["khoa"][0]
    assert [x["id"] for x in k["dot"]] == [x["id"] for x in c.get("/api/tro-ly/bao-luu/A00002", headers=h()).json()["dot"]]
    assert all(x["id"] not in (a["id"], b["id"]) for x in k["dot"])
    assert k["tuChoi"] == [
        {"s": iso(T + 30), "e": iso(T + 100), "ngay": 70, "boi": "Giả NS04 · NS04", "ngayTuChoi": iso(T + 2), "lyDo": "lần hai", "gui": "Giả NS02 · NS02"},
        {"s": iso(T + 30), "e": iso(T + 110), "ngay": 80, "boi": "Giả NS04 · NS04", "ngayTuChoi": iso(T), "lyDo": "quá dài, xin lại 60 ngày", "gui": "Giả NS01 · NS01"}]
    d = c.post(f"/api/tro-ly/bao-luu/ho-so/{eid}/chot", headers=h(), json={"s": iso(T + 30), "e": iso(T + 100), "reason": "ốm dài ngày (giả)"}).json()
    write.approve_res(d["id"], db, QL, World(db, 1), T + 3)
    x = next(x for x in c.get("/api/tro-ly/bao-luu/A00002", headers=h()).json()["dot"] if x["id"] == d["id"])
    assert (x["duyetBoi"], x["duyetNgay"], x["guiNgay"], x["choDuyet"]) == ("Giả NS04 · NS04", iso(T + 3), iso(T), False)


def test_tu_choi_qua_30_ngay_thi_thoi_hien(may, monkeypatch):
    from app.core.deps import Me

    c, db = may
    eid = c.get("/api/tro-ly/bao-luu/A00002", headers=h()).json()["id"]
    a = c.post(f"/api/tro-ly/bao-luu/ho-so/{eid}/chot", headers=h(), json={"s": iso(T + 30), "e": iso(T + 110), "reason": "ốm dài ngày (giả)"}).json()
    write.reject_res(a["id"], write.ReasonIn(reason="giả"), db, Me("NS04", "Giả NS04", "ql"), World(db, 1), T - 31)
    assert c.get("/api/tro-ly/bao-luu/A00002", headers=h()).json()["tuChoi"] == []
