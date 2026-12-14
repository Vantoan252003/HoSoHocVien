"""14/12: CSKH chốt được bảo lưu như GV, lưu xong báo Trợ lý, và bảo lưu nhập trên web còn nguyên sau lượt nạp sheet.

Tên, Gmail, mã khoá đều là giả; SQLite trong bộ nhớ (không đụng MySQL). Chạy: .venv/bin/python -m pytest tests/test_bao_luu_cskh.py
"""
import copy
import datetime as dt
from types import SimpleNamespace

import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models_all  # noqa: F401
from app.core import auth
from app.core import models as CM
from app.core.config import get_settings
from app.core.db import Base, get_db
from app.ho_so import deps, nap_sheet, read, tro_ly, views, write
from app.ho_so import models as M
from app.ho_so.bot import Bot
from app.ho_so.engine import World
from app.ho_so.nap_lai import cap_nhat
from app.ho_so.rules import d2n, iso, n2d

NOW = dt.datetime(2026, 12, 14, 8, 0)
T = d2n(NOW.date())
N = d2n(dt.date(2026, 11, 1))


def nguoi(vai):
    return SimpleNamespace(id="NS_" + vai, name=f"{vai} giả", label=f"{vai} giả · {vai}", role=vai, is_ql=vai == "ql")


CSKH, QL = nguoi("cskh"), nguoi("ql")


def hv(ma, gmail, bl=()):
    return [ma, "HV giả " + ma, gmail, "20W", "NLCB GRADE 1", "Đăng ký", N, N, None, [], [list(b) for b in bl], None, None, None, "", "", 10, None, "", "", "", ""]


def sheet(bl1=(), bl2=()):
    return {"ngay": T, "maMax": 99, "gop": [], "hv": [hv("A00001", "mot@example.com", bl1), hv("A00002", "hai@example.com", bl2)],
            "pk": {m: ["Tên giả", 0, "LON", [], "conv-" + m] for m in ("A00001", "A00002")}}


@pytest.fixture()
def db():
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    s = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    s.add(CM.Staff(id="NS01", name="Người giả", role="gv", login_code_hash="x"))
    nap_sheet.nap_moi(s, sheet(), None, "gia.html", NOW)
    s.commit()
    yield s
    s.close()


@pytest.fixture()
def goi(monkeypatch):
    """Ghi lại những lần web báo sang Trợ lý."""
    ds = []
    monkeypatch.setattr(tro_ly, "bao_luu_doi", lambda ma, viec, dot, ai="": ds.append((ma, viec, dot)) or True)
    return ds


def e_of(db, code):
    return db.scalar(select(M.Enrollment).where(M.Enrollment.code == code))


def dot(db, code):
    return list(db.scalars(select(M.Reservation).where(M.Reservation.enrollment_id == e_of(db, code).id).order_by(M.Reservation.start_on, M.Reservation.id)))


def ngay(s, e, reason=""):
    return write.ResIn(s=iso(s), e=iso(e), reason=reason)


def them(db, code, s, e, reason="", me=CSKH):
    return write.add_res(e_of(db, code).id, ngay(s, e, reason), db, me, World(db, 1), T)


def sang_hom_sau(db, D):
    kq = cap_nhat(db, copy.deepcopy(D), None, "gia.html", NOW + dt.timedelta(days=1))
    db.commit()
    return kq


# ------------------------------------------------------------------ quyền
@pytest.mark.parametrize("vai,ma", [("cskh", 200), ("gv", 200), ("ql", 200), ("sales", 403)])
def test_quyen_chot_bao_luu(db, goi, vai, ma):
    app = FastAPI()
    app.include_router(write.router)
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[deps.current_user] = lambda: nguoi(vai)
    app.dependency_overrides[deps.world] = lambda: World(db, 1)
    app.dependency_overrides[deps.today] = lambda: T
    c, eid = TestClient(app), e_of(db, "A00001").id
    assert c.post(f"/api/enrollments/{eid}/reservations", json={"s": iso(T), "e": iso(T + 10)}).status_code == ma
    assert c.post("/api/suggestions/conv-x/dismiss").status_code == ma
    assert c.post("/api/suggestions/conv-x/restore").status_code == ma
    assert len(dot(db, "A00001")) == (1 if ma == 200 else 0)


def test_cskh_khong_duoc_mo_them_quyen_khac(db):
    app = FastAPI()
    app.include_router(write.router)
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[deps.current_user] = lambda: CSKH
    app.dependency_overrides[deps.world] = lambda: World(db, 1)
    app.dependency_overrides[deps.today] = lambda: T
    c, eid = TestClient(app), e_of(db, "A00001").id
    assert c.post(f"/api/enrollments/{eid}/gmail", json={"gmail": "moi@example.com", "reason": "x"}).status_code == 403
    assert e_of(db, "A00001").gmail == "mot@example.com"
    them(db, "A00001", T, T + 91, "lý do giả")
    assert c.post(f"/api/reservations/{dot(db, 'A00001')[0].id}/approve").status_code == 403


# ------------------------------------------------------------------ cùng luật như GV, ghi đúng người
def test_cskh_cung_luat_va_lich_su_dung_nguoi(db, goi):
    with pytest.raises(HTTPException) as x:
        them(db, "A00001", T, T + 6)
    assert x.value.status_code == 422 and not dot(db, "A00001")
    them(db, "A00001", T, T + 7)
    r = dot(db, "A00001")[0]
    assert r.status == "approved" and r.requested_by == CSKH.label and r.source == "web"
    a = db.scalars(select(CM.AuditLog).where(CM.AuditLog.action == "reservation")).all()
    assert [x.actor for x in a] == [CSKH.label]


def test_qua_90_ngay_cho_quan_ly_roi_moi_bao_tro_ly(db, goi):
    with pytest.raises(HTTPException):
        them(db, "A00001", T, T + 91)  # thiếu lý do
    assert them(db, "A00001", T, T + 91, "lý do giả")["pending"] is True
    assert goi == []  # chưa duyệt thì chưa có hiệu lực
    rid = dot(db, "A00001")[0].id
    write.approve_res(rid, db, QL, World(db, 1), T)
    assert goi == [("A00001", "duyet", [[iso(T), iso(T + 91)]])]


def test_xoa_dot_cho_duyet_thi_khong_bao(db, goi):
    them(db, "A00001", T, T + 91, "lý do giả")
    write.delete_res(dot(db, "A00001")[0].id, write.ReasonIn(reason="nhập nhầm"), db, CSKH, World(db, 1), T)
    assert goi == [] and not dot(db, "A00001")


# ------------------------------------------------------------------ báo Trợ lý
def test_them_sua_xoa_deu_bao_du_cac_dot(db, goi):
    them(db, "A00001", T, T + 10)
    them(db, "A00001", T + 20, T + 30)
    write.edit_res(dot(db, "A00001")[0].id, ngay(T, T + 12, "lý do giả"), db, CSKH, World(db, 1), T)
    write.delete_res(dot(db, "A00001")[1].id, write.ReasonIn(reason="nhập nhầm"), db, CSKH, World(db, 1), T)
    write.delete_res(dot(db, "A00001")[0].id, write.ReasonIn(reason="nhập nhầm"), db, CSKH, World(db, 1), T)
    d1, d2, d3 = [iso(T), iso(T + 10)], [iso(T + 20), iso(T + 30)], [iso(T), iso(T + 12)]
    assert goi == [("A00001", "them", [d1]), ("A00001", "them", [d1, d2]), ("A00001", "sua", [d3, d2]), ("A00001", "xoa", [d3]), ("A00001", "xoa", [])]


GAN_TAY = "Đã lưu, nhưng chưa báo được Trợ lý. Gắn tay tag Bảo lưu trên Pancake"


def test_tro_ly_tat_thi_van_luu_va_nhac_lam_tay(db):
    """Cổng 9 không có ai nghe (conftest): gọi hỏng thật, việc lưu vẫn xong, người chốt thấy dòng nhắc."""
    assert get_settings().tro_ly_url.endswith(":9")
    assert them(db, "A00001", T, T + 10)["nhacTag"] == GAN_TAY + "."
    assert them(db, "A00002", T + 3, T + 13)["nhacTag"] == GAN_TAY + " vào ngày 17/12."
    rid = dot(db, "A00001")[0].id
    assert "Kiểm lại tag" in write.edit_res(rid, ngay(T, T + 12, "lý do giả"), db, CSKH, World(db, 1), T)["nhacTag"]
    assert "Kiểm lại tag" in write.delete_res(rid, write.ReasonIn(reason="nhập nhầm"), db, CSKH, World(db, 1), T)["nhacTag"]
    db.expire_all()
    assert not dot(db, "A00001") and len(dot(db, "A00002")) == 1


@pytest.mark.parametrize("tra", [{"loi": "Trợ lý trả lỗi 404"}, {}, RuntimeError("giả")])
def test_tro_ly_loi_kieu_nao_cung_khong_hong_viec_luu(db, monkeypatch, tra):
    def _call(*a, **k):
        if isinstance(tra, Exception):
            raise tra
        return tra

    monkeypatch.setattr(tro_ly, "_call", _call)
    assert them(db, "A00001", T, T + 10)["nhacTag"] == GAN_TAY + "."
    monkeypatch.setattr(tro_ly, "bao_luu_doi", lambda *a: 1 / 0)  # hỏng ngay lúc gọi
    assert them(db, "A00002", T, T + 10)["nhacTag"] == GAN_TAY + "."
    assert len(dot(db, "A00001")) == len(dot(db, "A00002")) == 1


def test_goi_dung_duong_dung_du_lieu(db, monkeypatch):
    ra = []
    monkeypatch.setattr(tro_ly, "_call", lambda path, body=None, timeout=6: ra.append((path, body, timeout)) or {"ok": True})
    assert them(db, "A00001", T, T + 10)["nhacTag"] is None
    assert ra == [("/api/bao-luu-doi", {"ma": "A00001", "viec": "them", "dot": [[iso(T), iso(T + 10)]], "ai": CSKH.label}, 3)]


# ------------------------------------------------------------------ chốt hai lần
def test_chot_hai_lan_chi_mot_ban_ghi(db, goi):
    a, b = them(db, "A00001", T, T + 10), them(db, "A00001", T, T + 10)
    assert len(dot(db, "A00001")) == 1 and b["daCo"] is True and (a["id"], a["endNew"], a["days"]) == (b["id"], b["endNew"], b["days"])
    assert len(db.scalars(select(CM.AuditLog).where(CM.AuditLog.action == "reservation")).all()) == 1


def test_hai_lan_bam_sat_nhau_lan_sau_doc_du_lieu_cu(db, goi):
    """Lần bấm sau đã đọc hồ sơ từ trước khi lần đầu lưu xong."""
    w_cu, eid = World(db, 1), e_of(db, "A00001").id
    a = write.add_res(eid, ngay(T, T + 10), db, CSKH, w_cu, T)
    b = write.add_res(eid, ngay(T, T + 10), db, CSKH, w_cu, T)
    assert len(dot(db, "A00001")) == 1 and a["endNew"] == b["endNew"]
    with pytest.raises(HTTPException) as x:
        write.add_res(eid, ngay(T + 2, T + 12), db, CSKH, w_cu, T)
    assert x.value.status_code == 422 and "vừa được lưu" in x.value.detail and len(dot(db, "A00001")) == 1


def test_gui_duyet_hai_lan_chi_mot_dot_cho(db, goi):
    a, b = them(db, "A00001", T, T + 91, "lý do giả"), them(db, "A00001", T, T + 91, "lý do giả")
    assert len(dot(db, "A00001")) == 1 and a["pending"] is b["pending"] is True and a["endNew"] == b["endNew"] and goi == []


def _req(khoa, host="127.0.0.1"):
    return SimpleNamespace(headers={"x-tro-ly-khoa": khoa} if khoa else {}, client=SimpleNamespace(host=host))


def test_tro_ly_lay_lai_du_cac_dot(db, goi, monkeypatch):
    monkeypatch.setattr(auth, "khoa_tro_ly", lambda: "k" * 64)
    them(db, "A00001", T, T + 10)
    them(db, "A00002", T, T + 91, "lý do giả")  # chờ duyệt: không có trong danh sách
    assert read.tro_ly_bao_luu(_req("k" * 64), db) == {"ok": True, "ds": {"A00001": [[iso(T), iso(T + 10), 1]]}}
    sang_hom_sau(db, sheet(bl1=[(T, T + 10), (T + 30, T + 40)]))  # đợt chỉ có ở sheet: nguồn 0; sửa trên web rồi: nguồn 1
    moi = lambda: read.tro_ly_bao_luu(_req("k" * 64), db)["ds"]["A00001"]  # noqa: E731
    assert moi() == [[iso(T), iso(T + 10), 1], [iso(T + 30), iso(T + 40), 0]]
    write.edit_res(dot(db, "A00001")[1].id, ngay(T + 30, T + 45, "lý do giả"), db, CSKH, World(db, 1), T)
    assert moi()[1] == [iso(T + 30), iso(T + 45), 1]
    for khoa, host in ((None, "127.0.0.1"), ("sai", "127.0.0.1"), ("k" * 64, "192.168.1.5")):
        with pytest.raises(HTTPException) as e:
            read.tro_ly_bao_luu(_req(khoa, host), db)
        assert e.value.status_code == 403


# ------------------------------------------------------------------ tab, Hỏi nhanh
def test_tab_cskh_khong_hien_so_va_hoi_nhanh_chi_dung(db):
    w = World(db, 1)
    assert "bl" not in views.tab_counts(w, T, "cskh", db)
    b = Bot(w, T, "cskh", "NS_cskh")
    assert "Vào tab <b>Bảo lưu</b>" in b.cach("bao luu") and 'data-v="bl"' in b.cach("bao luu")


# ------------------------------------------------------------------ lượt nạp sheet sáng hôm sau
def test_nap_sheet_khong_lam_mat_bao_luu_web(db, goi):
    them(db, "A00001", T, T + 10)
    them(db, "A00002", T, T + 91, "lý do giả")  # đang chờ duyệt
    rid = dot(db, "A00001")[0].id
    db.add(M.Reminder(enrollment_id=e_of(db, "A00001").id, task_key=f"bl:{rid}", done_on=NOW.date(), source="manual", marked_by="CSKH"))
    db.commit()
    for _ in range(2):  # sheet không có đợt nào
        kq = sang_hom_sau(db, sheet())
        assert "bao_luu_bot" not in kq and "bao_luu_them" not in kq
    r = dot(db, "A00001")
    assert [(x.id, x.start_on, x.end_on, x.source, x.requested_by) for x in r] == [(rid, n2d(T), n2d(T + 10), "web", CSKH.label)]
    assert dot(db, "A00002")[0].status == "pending"
    assert db.scalar(select(M.Reminder).where(M.Reminder.task_key == f"bl:{rid}")) is not None


def test_nap_sheet_ghi_dung_dot_do_thi_khong_nhan_doi(db, goi):
    them(db, "A00001", T, T + 10)
    assert sang_hom_sau(db, sheet(bl1=[(T, T + 10)]))["bao_luu_da_co"] == 1
    assert len(dot(db, "A00001")) == 1
    sang_hom_sau(db, sheet())  # sheet bỏ đợt đó: đợt web vẫn còn
    assert len(dot(db, "A00001")) == 1


def test_sheet_lech_ngay_thi_giu_theo_web_khong_cong_hai_lan(db, goi):
    them(db, "A00001", T, T + 10)
    D = sheet(bl1=[(T, T + 9), (T + 30, T + 40)])  # dòng đầu chồng ngày với web, dòng sau là đợt khác
    kq = sang_hom_sau(db, D)
    assert kq["bao_luu_giu_web"] == 1 and kq["bao_luu_them"] == 1
    assert [(x.start_on, x.end_on, x.source) for x in dot(db, "A00001")] == [(n2d(T), n2d(T + 10), "web"), (n2d(T + 30), n2d(T + 40), "sheet")]
    assert World(db, 1).by_code["A00001"].tla() == 20
    assert "bao_luu_giu_web" not in sang_hom_sau(db, D)  # sheet không đổi nữa thì không báo lại
    a = db.scalars(select(CM.AuditLog).where(CM.AuditLog.action == "reservation-sheet")).all()
    assert len(a) == 1 and "14/12–23/12" in a[0].detail and "14/12–24/12" in a[0].detail


def test_sheet_noi_tiep_khong_phai_chong(db, goi):
    them(db, "A00001", T, T + 10)
    assert sang_hom_sau(db, sheet(bl1=[(T + 10, T + 20)]))["bao_luu_them"] == 1  # học lại rồi nghỉ tiếp cùng ngày: hai đợt thật


def test_web_sua_roi_sheet_sua_khac_thi_giu_web(db, goi):
    sang_hom_sau(db, sheet(bl1=[(T, T + 10)]))
    write.edit_res(dot(db, "A00001")[0].id, ngay(T, T + 20, "lý do giả"), db, CSKH, World(db, 1), T)
    sang_hom_sau(db, sheet(bl1=[(T, T + 15)]))
    assert [x.end_on for x in dot(db, "A00001")] == [n2d(T + 20)]


def test_sua_va_xoa_dot_sheet_tren_web_khong_bi_sheet_lam_lai(db, goi):
    D = sheet(bl1=[(T, T + 10)], bl2=[(T, T + 10)])
    sang_hom_sau(db, D)
    write.edit_res(dot(db, "A00001")[0].id, ngay(T, T + 20, "lý do giả"), db, CSKH, World(db, 1), T)
    write.delete_res(dot(db, "A00002")[0].id, write.ReasonIn(reason="huỷ kỳ"), db, CSKH, World(db, 1), T)
    sang_hom_sau(db, D)
    assert [x.end_on for x in dot(db, "A00001")] == [n2d(T + 20)] and not dot(db, "A00002")
