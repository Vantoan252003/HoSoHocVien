"""13/12: ô xưng hô theo người (students.salutation) nhận chữ gõ tay, có lịch sử đổi.

Dữ liệu giả, SQLite trong bộ nhớ (không đụng MySQL). Chạy: .venv/bin/python -m pytest tests/test_xung_ho.py
"""
import copy
import datetime as dt
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

import app.models_all  # noqa: F401
from app.core import models as CM
from app.core.db import Base
from app.ho_so import models as M
from app.ho_so import nap_sheet, write
from app.ho_so.engine import World
from app.ho_so.nap_lai import cap_nhat
from app.ho_so.rules import d2n

NOW = dt.datetime(2026, 12, 13, 8, 0)
N = d2n(dt.date(2026, 11, 1))
T = d2n(dt.date(2026, 12, 13))
ME = SimpleNamespace(id="NS16", label="Sales giả · Sales", role="sales")


def hv(ma, gmail):
    return [ma, "HV giả " + ma, gmail, "20W", "NLCB GRADE 1", "Đăng ký", N, N, None, [], [], None, None, None, "", "", 10, None, "", "", "", ""]


SHEET = {"ngay": N + 40, "maMax": 99, "hv": [hv("A00001", "mot@gmail.com"), hv("A00002", "hai@gmail.com")], "gop": [],
         "pk": {m: ["Tên giả", 0, "LON", ["0900000000"], "conv-" + m] for m in ("A00001", "A00002")}}


@pytest.fixture()
def db():
    eng = create_engine("sqlite://")
    Base.metadata.create_all(eng)
    s = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    s.add(CM.Staff(id="NS01", name="Người giả", role="gv", login_code_hash="x"))
    nap_sheet.nap_moi(s, copy.deepcopy(SHEET), None, "gia.html", NOW)
    s.commit()
    yield s
    s.close()


def e_of(db, code):
    return db.scalar(select(M.Enrollment).where(M.Enrollment.code == code))


def lich_su(db):
    return list(db.scalars(select(M.AuditLog).where(M.AuditLog.action == "salutation").order_by(M.AuditLog.id)))


def doi(db, sid, v):
    return write.set_salutation(sid, write.SalutIn(value=v), db, ME, T)


def moi(**kw):
    return write.NewIn(**{"regType": "first", "fb": "Khách giả", "gmail": "moi@gmail.com", "phone": "0900000009", "goi": "20W",
                          "rd": "2026-12-13", "sd": "2026-12-14", **kw})


@pytest.mark.parametrize("gui, luu", [("anh", "anh"), ("Bom", "Bom"), ("Sr", "Sr"), ("  sư   cô ", "sư cô"), ("chị Liên", "chị Liên"), ("mẹ", "mẹ"), ("Chị", "chị"), ("SƯ CÔ", "sư cô"), ("sr", "sr")])
def test_nhan_chu_go_tay_giu_hoa_thuong(db, gui, luu):
    sid = e_of(db, "A00001").student_id
    assert doi(db, sid, gui) == {"ok": True, "value": luu, "changed": True}
    assert db.get(M.Student, sid).salutation == luu


@pytest.mark.parametrize("gui", ["", "   ", "\n", "x" * 21, "<b>anh</b>", "123", "anh_em"])
def test_chan_rong_dai_va_ky_tu_la(db, gui):
    sid = e_of(db, "A00001").student_id
    with pytest.raises(HTTPException) as e:
        doi(db, sid, gui)
    assert e.value.status_code == 422 and not lich_su(db) and not db.get(M.Student, sid).salutation


def test_lich_su_ghi_ai_tu_gi_sang_gi_va_khong_ghi_khi_khong_doi(db):
    sid = e_of(db, "A00001").student_id
    doi(db, sid, "anh"); doi(db, sid, "Bom")
    assert doi(db, sid, " Bom ")["changed"] is False
    ls = lich_su(db)
    assert [x.actor for x in ls] == [ME.label] * 2 and [x.enrollment_code for x in ls] == ["A00001"] * 2
    assert "chưa có → “anh”" in ls[0].detail and "“anh” → “Bom”" in ls[1].detail


def test_hoc_vien_khong_co_thi_404(db):
    with pytest.raises(HTTPException) as e:
        doi(db, 99999, "anh")
    assert e.value.status_code == 404


def test_tao_ho_so_moi_luu_xung_ho(db):
    r = write.create(moi(salutation="Bom"), db, ME, World(db, 1), T)
    assert db.get(M.Student, r["studentId"]).salutation == "Bom"
    assert lich_su(db)[-1].enrollment_code == r["code"]


def test_xung_ho_sai_thi_khong_tao_ho_so(db):
    truoc = len(list(db.scalars(select(M.Enrollment))))
    with pytest.raises(HTTPException):
        write.create(moi(salutation="x" * 21), db, ME, World(db, 1), T)
    assert len(list(db.scalars(select(M.Enrollment)))) == truoc


def test_gia_han_lay_lai_chu_cu_va_khong_gui_thi_giu_nguyen(db):
    e = e_of(db, "A00001")
    doi(db, e.student_id, "Sr")
    b = moi(regType="renewal", previousId=e.id, gmail="mot@gmail.com", sd=None)
    assert write.check_new(b, db, ME, World(db, 1), T)["salutation"] == "Sr"
    r = write.create(b, db, ME, World(db, 1), T)
    assert r["studentId"] == e.student_id and db.get(M.Student, e.student_id).salutation == "Sr"
    assert len(lich_su(db)) == 1


def test_kiem_theo_gmail_cu_va_khach_moi(db):
    doi(db, e_of(db, "A00002").student_id, "cô")
    assert write.check_new(moi(gmail="hai@gmail.com"), db, ME, World(db, 1), T)["salutation"] == "cô"
    assert write.check_new(moi(), db, ME, World(db, 1), T)["salutation"] is None


def test_nap_lai_sheet_khong_mat_xung_ho(db):
    sid = e_of(db, "A00001").student_id
    doi(db, sid, "Bom")
    D = copy.deepcopy(SHEET)
    D["hv"][0][1] = "Tên mới trên sheet"
    D["hv"].append(hv("A00003", "ba@gmail.com"))
    cap_nhat(db, D, None, "gia.html", NOW)
    db.commit()
    assert e_of(db, "A00003") is not None
    assert e_of(db, "A00001").student_id == sid and db.get(M.Student, sid).salutation == "Bom"


def test_cot_du_rong(db):
    assert M.Student.__table__.c.salutation.type.length == write.XUNG_HO_TOI_DA


# ------------------------------------------------------------------ 13/12 tối: ghi chú chỉ còn mã ⇒ khoá cũ chọn theo hồ sơ
def test_ghi_chu_pancake_chi_con_ma(db):
    for b in (moi(), moi(sd=None), moi(regType="renewal", previousId=e_of(db, "A00001").id, gmail="mot@gmail.com", sd=None)):
        k = write.check_new(b, db, ME, World(db, 1), T)
        assert k["preview"]["pancakeNote"] == k["code"]


def test_tim_khoa_cu_theo_ho_so_khoa_het_han_muon_nhat_dung_dau(db):
    from app.ho_so import read

    cu = e_of(db, "A00001")
    r = write.create(moi(regType="renewal", previousId=cu.id, gmail="mot@gmail.com", sd=None), db, ME, World(db, 1), T)
    # ghi chú Pancake chỉ có mã CŨ: vẫn phải ra khoá mới nhất của người đó trước
    rows = read.pancake_find(read.TimPK(ma=["A00001"]), ME, World(db, 1), T)["rows"]
    assert [x["code"] for x in rows] == [r["code"], "A00001"]
    assert rows[0]["end"] is None and rows[1]["end"]  # khoá chưa kích hoạt chưa có ngày hết hạn
    # khoá mới đã chạy ⇒ xếp theo ngày hết hạn
    e = db.get(M.Enrollment, r["id"]); e.start_on = dt.date(2027, 5, 1); db.commit()
    rows = read.pancake_find(read.TimPK(ma=["A00001"]), ME, World(db, 1), T)["rows"]
    assert rows[0]["code"] == r["code"] and rows[0]["end"] > rows[1]["end"]

# ---- cửa chỉ đọc cho Trợ lý CSKH (13/12)
def req_tl(khoa, host="127.0.0.1"):
    return SimpleNamespace(headers={"x-tro-ly-khoa": khoa} if khoa is not None else {}, client=SimpleNamespace(host=host))


def test_tro_ly_doc_xung_ho_theo_ma_khoa(db, monkeypatch):
    from app.core import auth
    from app.ho_so import read

    monkeypatch.setattr(auth, "khoa_tro_ly", lambda: "k" * 64)
    assert read.tro_ly_xung_ho(req_tl("k" * 64), db) == {"ok": True, "ds": {}}  # ô trống thì không có trong danh sách
    e_of(db, "A00001").student.salutation = "Bom"
    db.commit()
    truoc = db.query(M.AuditLog).count() if hasattr(M, "AuditLog") else None
    assert read.tro_ly_xung_ho(req_tl("k" * 64), db)["ds"] == {"A00001": "Bom"}
    assert truoc is None or db.query(M.AuditLog).count() == truoc


@pytest.mark.parametrize("khoa,host", [(None, "127.0.0.1"), ("sai", "127.0.0.1"), ("k" * 64, "192.168.1.5")])
def test_tro_ly_sai_khoa_hay_may_khac_thi_403(db, monkeypatch, khoa, host):
    from app.core import auth
    from app.ho_so import read

    monkeypatch.setattr(auth, "khoa_tro_ly", lambda: "k" * 64)
    with pytest.raises(HTTPException) as e:
        read.tro_ly_xung_ho(req_tl(khoa, host), db)
    assert e.value.status_code == 403


# ---- cửa chỉ đọc huy hiệu Đồng Hành cho Trợ lý (15/12)
def test_tro_ly_doc_dong_hanh_theo_nguoi(db, monkeypatch):
    from app.core import auth
    from app.ho_so import dong_hanh, engine, read

    monkeypatch.setattr(auth, "khoa_tro_ly", lambda: "k" * 64)
    monkeypatch.setattr(engine, "_cache", {"world": None})
    monkeypatch.setattr(dong_hanh, "ma_duoc_len", lambda: frozenset())
    assert read.tro_ly_dong_hanh(req_tl("k" * 64), db) == {"ok": True, "ds": []}  # chưa có danh sách duyệt ⇒ tắt êm
    monkeypatch.setattr(dong_hanh, "ma_duoc_len", lambda: dong_hanh.chuan(["a00002", "B99999"]))
    r = read.tro_ly_dong_hanh(req_tl("k" * 64), db)
    assert r == {"ok": True, "ds": ["A00002"]}  # người kia không có mã trong danh sách
    w = engine.get_world(db)
    assert set(r["ds"]) == {h.code for ds in w.P.values() if dong_hanh.khoa_dh(ds) for h in ds}  # cùng tập người với nút lọc trên web
    assert not any("@" in m or "giả" in m for m in r["ds"])  # chỉ mã khoá


@pytest.mark.parametrize("khoa,host", [(None, "127.0.0.1"), ("sai", "127.0.0.1"), ("k" * 64, "192.168.1.5")])
def test_tro_ly_dong_hanh_sai_khoa_thi_403(db, monkeypatch, khoa, host):
    from app.core import auth
    from app.ho_so import read

    monkeypatch.setattr(auth, "khoa_tro_ly", lambda: "k" * 64)
    with pytest.raises(HTTPException) as e:
        read.tro_ly_dong_hanh(req_tl(khoa, host), db)
    assert e.value.status_code == 403
