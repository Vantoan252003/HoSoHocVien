"""Kiểm logic kích hoạt khoá học từ khung Trợ lý (kich_hoat_tro_ly.py) — dữ liệu giả, không đụng MySQL."""
from app.ho_so import kich_hoat_tro_ly as kh
from app.ho_so.engine import Enr, World
from app.ho_so.rules import fmt, iso, make_day


def mk_enr(id_=1, code="A99001", goi="20W", rd=None, sd=None, sid=1, gmail="gia@example.com"):
    return Enr(
        id=id_, code=code, base=code, sid=sid, fb="HV Giả", full_name="", gmail=gmail, phone="",
        goi=goi, course="NLCB", study_path="", reg_type="first", rd=rd, sd=sd, bonus=None,
        via="web", legacy_book="", sheet_note="", sheet_res_note="", sheet_name_note="", sheet_renewal=None,
    )


def mk_world(enrs, salutation=None):
    w = object.__new__(World)
    w.E = {e.id: e for e in enrs}
    w.by_code = {e.code: e for e in enrs}
    w.P = {}
    for e in enrs:
        w.P.setdefault(e.sid, []).append(e)
    w.by_sid = w.P
    w.by_conv = {}
    w.salutation = salutation or {}
    for e in enrs:  # như World.__init__: hạn kích hoạt tính sẵn
        if e.sd is None and e.rd:
            e.han_kh = w.activation(e)[0]
    return w


def test_tinh_kich_hoat_binh_thuong_va_goi_tu_hoc():
    T = make_day(2026, 12, 17)
    h1 = mk_enr(1, "A99001", goi="20W", rd=make_day(2026, 11, 1), sd=None)
    h2 = mk_enr(2, "A99002", goi="TH", rd=make_day(2026, 11, 1), sd=None, sid=2, gmail="tuhoc@example.com")
    w = mk_world([h1, h2], {1: "chị", 2: "anh"})

    r1 = kh.tinh_kich_hoat(w, h1, None, T)
    assert r1["error"] is None
    assert r1["batDau"] == iso(T)
    assert r1["ketThuc"] == iso(T + 168)
    assert r1["soNgayHoc"] == 168
    assert r1["choPhepBaoLuu"] is True
    assert r1["xungHo"] == "chị"
    assert r1["hetHanKichHoat"] is False and r1["moLai"] is None

    r2 = kh.tinh_kich_hoat(w, h2, "2026-12-20", T)
    assert r2["error"] is None
    assert r2["choPhepBaoLuu"] is False
    assert r2["xungHo"] == "anh"


def test_khoa_gia_han_khi_khoa_cu_chua_het_goi_y_ngay_sau_va_chan_trung():
    T = make_day(2026, 12, 17)
    cu = mk_enr(1, "A99001", goi="20W", rd=make_day(2026, 8, 1), sd=make_day(2026, 8, 1))  # hết 16/01/2027
    moi = mk_enr(2, "A99002", goi="20W", rd=make_day(2026, 12, 1), sd=None)
    w = mk_world([cu, moi])

    assert kh.de_xuat_ngay(w, moi, T) == cu.end() + 1
    # Chọn ngày trùng khoá cũ → bị chặn
    trung = kh.tinh_kich_hoat(w, moi, "2026-12-20", T)
    assert trung["error"] and fmt(cu.end()) in trung["error"]
    # Chọn ngày ngay sau khoá cũ → hợp lệ, hạn 6 tháng tính từ hết hạn khoá cũ
    ok = kh.tinh_kich_hoat(w, moi, iso(cu.end() + 1), T)
    assert ok["error"] is None
    assert ok["hanKichHoat"] == "2027-07-16"
    assert ok["hetHanKichHoat"] is False


def test_het_han_kich_hoat_bi_chan_han_va_khoa_da_kich_hoat_bi_chan():
    """18/12 thầy: quá hạn kích hoạt thì KHÔNG ai kích hoạt được, kể cả ghi lý do; chỉ Quản lý mở lại trên web."""
    T = make_day(2026, 12, 17)
    h_qua = mk_enr(1, "A99001", goi="20W", rd=make_day(2026, 5, 1), sd=None)  # hạn 01/11/2026
    h_da = mk_enr(2, "A99002", goi="20W", rd=make_day(2026, 10, 1), sd=make_day(2026, 11, 1), sid=2, gmail="da@example.com")
    h_sau = mk_enr(3, "A99003", goi="20W", rd=make_day(2026, 11, 1), sd=None, sid=3, gmail="sau@example.com")  # hạn 01/05/2027
    w = mk_world([h_qua, h_da, h_sau])

    assert h_qua.status(T) == ("Hết hạn kích hoạt", "mute")
    assert h_qua.status(make_day(2026, 11, 1))[0] == "Chưa kích hoạt"  # đúng ngày hạn vẫn còn kích hoạt được
    r_qua = kh.tinh_kich_hoat(w, h_qua, "2026-12-17", T)
    assert r_qua["hetHanKichHoat"] is True
    assert r_qua["error"] and "hết hạn kích hoạt ngày 01/11/2026" in r_qua["error"] and "Quản lý mở lại" in r_qua["error"]
    assert kh.mot_khoa(h_qua, w, T)["trangThai"] == "Hết hạn kích hoạt"
    # Quản lý mở lại ⇒ về "Chưa kích hoạt", kích hoạt như thường, không tính hạn mới
    h_qua.mo_lai = {"ngay": T, "ai": "QL · NS00", "lyDo": "ốm dài ngày", "han": h_qua.han_kh}
    assert h_qua.status(T)[0] == "Chưa kích hoạt"
    r_mo = kh.tinh_kich_hoat(w, h_qua, "2026-12-17", T)
    assert r_mo["error"] is None and r_mo["moLai"]["lyDo"] == "ốm dài ngày"
    h_qua.mo_lai = None

    # chưa hết hạn nhưng chọn ngày bắt đầu sau hạn ⇒ chặn
    r_sau = kh.tinh_kich_hoat(w, h_sau, "2027-05-02", T)
    assert r_sau["error"] and "sau hạn kích hoạt 01/05/2027" in r_sau["error"]
    assert kh.tinh_kich_hoat(w, h_sau, "2027-05-01", T)["error"] is None

    r_truoc = kh.tinh_kich_hoat(w, h_qua, "2026-04-01", T)
    assert r_truoc["error"] and "trước ngày đăng ký" in r_truoc["error"]

    r_da = kh.tinh_kich_hoat(w, h_da, "2026-12-17", T)
    assert r_da["daKichHoat"] is True
    assert r_da["error"] and "đã kích hoạt" in r_da["error"]


def test_qua_han_kich_hoat_thi_bo_dong_nhac_ke_ca_con_ton():
    """18/12 BÍ THƯ duyệt (SỞ Y TẾ phát hiện): hạn rơi vào ngày 1–7 thì dòng Nhắc kích hoạt (nhắc đầu tháng) nằm ở Còn tồn
    qua cả ngày hạn. Qua hạn thì bỏ; đúng ngày hạn vẫn hiện. Không xét mở lại (viec-cskh.mjs cùng luật)."""
    h = mk_enr(1, "A99001", rd=make_day(2026, 8, 3), sd=None)
    w = mk_world([h])
    assert h.han_kh == make_day(2027, 2, 3)
    nhac = make_day(2027, 2, 1)
    assert [x["group"] for x in w.tasks_on(h, nhac, nhac)] == ["kh"]
    assert [x["group"] for x in w.tasks_on(h, nhac, make_day(2027, 2, 3))] == ["kh"]  # Còn tồn, đúng ngày hạn
    assert w.tasks_on(h, nhac, make_day(2027, 2, 4)) == []  # qua hạn: bỏ
    h.mo_lai = {"ngay": make_day(2027, 2, 4), "ai": "QL", "lyDo": "x", "han": h.han_kh}
    assert w.tasks_on(h, nhac, make_day(2027, 2, 4)) == []  # mở lại cũng không nhắc lại


# ---------------------------------------------------------------- 17/12 SỞ XÂY DỰNG soát: cửa hẹp qua máy chủ, SQLite trong bộ nhớ
import datetime as dt  # noqa: E402

import pytest  # noqa: E402
from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine, select  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

import app.models_all  # noqa: F401,E402
from app.core import auth  # noqa: E402
from app.core import models as CM  # noqa: E402
from app.core.db import Base, get_db  # noqa: E402
from app.ho_so import deps, nap_sheet  # noqa: E402
from app.ho_so import models as M  # noqa: E402
from app.ho_so.rules import d2n  # noqa: E402

NOW = dt.datetime(2026, 12, 17, 9, 0)
TD = d2n(NOW.date())
KHOA = "k" * 64


def _hv(ma, gmail, rd, sd):
    return [ma, "HV giả " + ma, gmail, "20W", "NLCB GRADE 1", "Đăng ký", rd, sd, None, [], [], None, None, None, "", "", 10, None, "", "", "", ""]


@pytest.fixture()
def may(monkeypatch):
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    db = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    for i, r in (("NS01", "gv"), ("NS02", "cskh"), ("NS03", "sales"), ("NS06", None)):
        db.add(CM.Staff(id=i, name="Giả " + i, role=r, shift_role="gv", login_code_hash=i, active=True))
    nap_sheet.nap_moi(db, {"ngay": TD, "maMax": 99, "gop": [], "pk": {}, "hv": [_hv("A00001", "mot@example.com", TD - 10, None)]},
                      None, "gia.html", NOW)
    db.commit()
    monkeypatch.setattr(auth, "khoa_tro_ly", lambda: KHOA)
    monkeypatch.setattr(auth, "_client", lambda req: "127.0.0.1")
    app = FastAPI()
    app.include_router(kh.router)
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[deps.world] = lambda: World(db, 1)
    app.dependency_overrides[deps.today] = lambda: TD
    yield TestClient(app), db
    db.close()


def _h(nguoi="NS02", khoa=KHOA):  # 19/12 thầy: GV (NS01) không kích hoạt được
    return {"x-tro-ly-khoa": khoa, "x-tro-ly-nguoi": nguoi}


def _eid(db):
    return db.scalar(select(M.Enrollment.id).where(M.Enrollment.code == "A00001"))


@pytest.mark.parametrize("dau", [{}, _h("NS02", "sai"), _h("NS06"), _h(""), _h("NS01")])
def test_cua_kich_hoat_can_khoa_va_nguoi_co_vai(may, dau):
    c, db = may
    assert c.post(f"/api/tro-ly/kich-hoat/ho-so/{_eid(db)}/kiem", headers=dau, json={}).status_code == 403


def test_chot_roi_hoan_tac_dung_nguoi_trong_10_phut(may):
    c, db = may
    eid = _eid(db)
    r = c.post(f"/api/tro-ly/kich-hoat/ho-so/{eid}/chot", headers=_h(), json={"sd": "2026-12-17"})
    assert r.status_code == 200 and db.get(M.Enrollment, eid).start_on == dt.date(2026, 12, 17)
    nk = db.scalar(select(CM.AuditLog).where(CM.AuditLog.action == "activate"))
    assert nk.actor == "Giả NS02 · NS02" and "A00001" in nk.detail
    # người khác không hoàn tác được
    assert c.post(f"/api/tro-ly/kich-hoat/ho-so/{eid}/huy", headers=_h("NS03"), json={"sd": "2026-12-17"}).status_code == 409
    assert c.post(f"/api/tro-ly/kich-hoat/ho-so/{eid}/huy", headers=_h(), json={"sd": "2026-12-17"}).status_code == 200
    assert db.get(M.Enrollment, eid).start_on is None
    assert db.scalar(select(CM.AuditLog).where(CM.AuditLog.action == "activate_undo")) is not None


def test_qua_10_phut_hoac_khoa_khong_do_tro_ly_kich_hoat_thi_khong_hoan_tac(may):
    c, db = may
    eid = _eid(db)
    assert c.post(f"/api/tro-ly/kich-hoat/ho-so/{eid}/chot", headers=_h(), json={"sd": "2026-12-17"}).status_code == 200
    nk = db.scalar(select(CM.AuditLog).where(CM.AuditLog.action == "activate"))
    nk.at = dt.datetime.now() - dt.timedelta(minutes=11)
    db.commit()
    assert c.post(f"/api/tro-ly/kich-hoat/ho-so/{eid}/huy", headers=_h(), json={"sd": "2026-12-17"}).status_code == 409
    db.delete(nk)  # khoá có ngày bắt đầu mà không có lần kích hoạt nào trong Trợ lý (vd sửa trên web, sheet)
    db.commit()
    assert c.post(f"/api/tro-ly/kich-hoat/ho-so/{eid}/huy", headers=_h(), json={"sd": "2026-12-17"}).status_code == 409
    assert db.get(M.Enrollment, eid).start_on == dt.date(2026, 12, 17)


def test_het_han_kich_hoat_ghi_ly_do_cung_khong_qua_chi_quan_ly_mo_lai(may):
    """18/12 thầy: hết hạn kích hoạt ⇒ cửa hẹp và web đều chặn; chỉ Quản lý mở lại (bắt buộc lý do, có nhật ký); mở lại xong kích hoạt như thường."""
    from app.ho_so import write

    c, db = may
    c.app.include_router(write.router)
    vai = {"r": "gv"}
    c.app.dependency_overrides[deps.current_user] = lambda: deps.Me("NS0" + ("0" if vai["r"] == "ql" else "1"), "Giả", vai["r"], "gv")
    e = db.get(M.Enrollment, _eid(db))
    e.registered_on = dt.date(2026, 5, 1)  # hạn 01/11/2026
    db.commit()
    from app.ho_so import read

    c.app.include_router(read.router)
    doc = lambda: c.get("/api/tro-ly/het-han-kich-hoat", headers={"x-tro-ly-khoa": KHOA}).json()  # noqa: E731
    ds = lambda: doc()["ds"]  # noqa: E731
    assert c.get("/api/tro-ly/het-han-kich-hoat").status_code == 403
    url = f"/api/tro-ly/kich-hoat/ho-so/{e.id}"
    k = c.post(url + "/kiem", headers=_h(), json={}).json()
    assert k["hetHanKichHoat"] is True and "01/11/2026" in k["error"]
    assert ds() == {"A00001": "2026-11-01"}
    r = c.post(url + "/chot", headers=_h(), json={"sd": "2026-12-17", "reason": "Học viên ốm dài ngày"})
    assert r.status_code == 422 and "Quản lý mở lại" in r.json()["detail"]
    # web: sửa hồ sơ điền ngày bắt đầu, hay dời ngày đăng ký cho khỏi hết hạn, đều bị chặn; sửa tên thì được
    sua = {"fb": "HV giả A00001", "phone": "", "fullName": "", "studyPath": "", "course": "NLCB GRADE 1", "rd": "2026-05-01", "sd": None, "note": ""}
    assert c.post(f"/api/enrollments/{e.id}/check-edit", json={**sua, "sd": "2026-12-17"}).json()["error"].startswith("Khoá A00001 đã hết hạn kích hoạt")
    assert c.post(f"/api/enrollments/{e.id}/check-edit", json={**sua, "rd": "2026-12-01"}).json()["error"].startswith("Khoá A00001 đã hết hạn kích hoạt")
    assert c.patch(f"/api/enrollments/{e.id}", json={**sua, "sd": "2026-12-17"}).status_code == 422
    assert c.patch(f"/api/enrollments/{e.id}", json={**sua, "fb": "HV đổi tên"}).status_code == 200
    # chỉ Quản lý mở lại, phải có lý do
    assert c.post(f"/api/enrollments/{e.id}/mo-kich-hoat", json={"reason": "ốm dài ngày"}).status_code == 403
    vai["r"] = "ql"
    assert c.post(f"/api/enrollments/{e.id}/mo-kich-hoat", json={"reason": " "}).status_code == 422
    assert c.post(f"/api/enrollments/{e.id}/mo-kich-hoat", json={"reason": "ốm dài ngày, có giấy"}).status_code == 200
    nk = db.scalar(select(CM.AuditLog).where(CM.AuditLog.action == "activate-reopen"))
    assert nk.actor == "Giả · NS00" and "01/11/2026" in nk.detail and "ốm dài ngày, có giấy" in nk.detail
    assert c.post(f"/api/enrollments/{e.id}/mo-kich-hoat", json={"reason": "lần nữa"}).status_code == 409  # đã mở rồi
    assert ds() == {} and doc()["moLai"] == {"A00001": "2026-11-01"}  # đã mở lại: sang cờ mở lại
    # Hoàn tác trong 10 giây: khoá về Hết hạn kích hoạt, mở lại được lần nữa
    assert c.post(f"/api/enrollments/{e.id}/mo-kich-hoat/hoan-tac").status_code == 200
    assert db.scalar(select(M.ActivationReopen)) is None
    assert db.scalar(select(CM.AuditLog).where(CM.AuditLog.action == "activate-reopen-undo")) is not None
    assert c.post(url + "/kiem", headers=_h(), json={}).json()["hetHanKichHoat"] is True
    assert c.post(f"/api/enrollments/{e.id}/mo-kich-hoat", json={"reason": "ốm dài ngày, có giấy"}).status_code == 200
    r = db.scalar(select(M.ActivationReopen))
    r.created_at = dt.datetime.now() - dt.timedelta(seconds=31)  # quá hạn Hoàn tác
    db.commit()
    assert c.post(f"/api/enrollments/{e.id}/mo-kich-hoat/hoan-tac").status_code == 409
    r.created_at = dt.datetime.now()
    db.commit()
    vai["r"] = "gv"
    assert c.post(f"/api/enrollments/{e.id}/mo-kich-hoat/hoan-tac").status_code == 403
    vai["r"] = "ql"
    k = c.post(url + "/kiem", headers=_h(), json={"sd": "2026-12-17"}).json()
    assert k["error"] is None and k["hetHanKichHoat"] is False and k["moLai"]["ai"] == "Giả · NS00"
    assert c.post(url + "/chot", headers=_h(), json={"sd": "2026-12-17"}).status_code == 200
    assert db.get(M.Enrollment, e.id).start_on == dt.date(2026, 12, 17)


def test_nap_sheet_hang_ngay_khong_mat_dau_mo_lai(may):
    """Nạp sheet sáng hôm sau (nap_lai) không đụng bảng mở lại; mã bị sheet bỏ mà đã mở lại thì giữ."""
    from app.ho_so import nap_lai

    c, db = may
    e = db.get(M.Enrollment, _eid(db))
    e.registered_on = dt.date(2026, 5, 1)
    db.add(M.ActivationReopen(enrollment_id=e.id, deadline_on=dt.date(2026, 11, 1), reopened_by="Giả · NS00", reopened_on=NOW.date(), reason="ốm"))
    db.commit()
    assert e.id in nap_lai._codes_touched_on_web(db)
    assert World(db, 2).E[e.id].status(TD)[0] == "Chưa kích hoạt"
    khac = [_hv(f"A000{i:02d}", f"hv{i}@example.com", TD - 5, None) for i in range(2, 14)]
    # sáng hôm sau: sheet y cũ (cộng một mã mới) ⇒ dấu mở lại còn nguyên
    nap_lai.cap_nhat(db, {"ngay": TD + 1, "maMax": 99, "gop": [], "pk": {}, "hv": [_hv("A00001", "mot@example.com", TD - 10, None), *khac]},
                     None, "gia2.html", NOW + dt.timedelta(days=1))
    db.commit()
    assert db.scalar(select(M.ActivationReopen).where(M.ActivationReopen.enrollment_id == e.id)) is not None
    # sheet bỏ hẳn mã A00001 ⇒ không xoá hồ sơ đã mở lại
    nap_lai.cap_nhat(db, {"ngay": TD + 2, "maMax": 99, "gop": [], "pk": {}, "hv": khac}, None, "gia3.html", NOW + dt.timedelta(days=2))
    db.commit()
    assert db.get(M.Enrollment, e.id) is not None
    assert db.scalar(select(M.ActivationReopen).where(M.ActivationReopen.enrollment_id == e.id)) is not None


def test_the_hoc_vien_co_o_het_han_kich_hoat_va_co_mo_lai(tmp_path):
    """18/12 BÍ THƯ duyệt (SGD đề nghị): the-hoc-vien.json có hkHet / hkMoLai / hk lấy từ app (cửa het-han-kich-hoat)."""
    import importlib.util
    import json
    import shutil
    from pathlib import Path

    kho = Path(__file__).resolve().parents[2]
    (tmp_path / "demo").mkdir()
    (tmp_path / "copilot" / "data").mkdir(parents=True)
    shutil.copy(kho / "ban-goc" / "demo" / "xuat-the-hv.py", tmp_path / "demo" / "xuat-the-hv.py")
    shutil.copy(kho / "copilot" / "data" / "luat-goi.json", tmp_path / "copilot" / "data" / "luat-goi.json")
    sp = importlib.util.spec_from_file_location("xuat_the_hv_thu", tmp_path / "demo" / "xuat-the-hv.py")
    m = importlib.util.module_from_spec(sp)
    sp.loader.exec_module(m)

    def hv(ma, gm, sd):
        return [ma, "HV " + ma, gm, "20W", "NLCB", "Đăng ký", 20000, sd, None, [], [], None, None, None, "", ""]

    data = {"ngay": 20800, "hv": [hv("A00001", "a@example.com", None), hv("A00002", "b@example.com", None), hv("A00003", "c@example.com", None),
                                  hv("A00004", "d@example.com", 20100)], "pk": {}}
    ra = tmp_path / "ra"
    ra.mkdir()
    m.xuat(data, str(ra), {"het": {"A00001": "2026-11-01", "A00004": "2026-11-01"}, "moLai": {"A00002": "2026-10-01"}})
    the = json.loads((ra / "the-hoc-vien.json").read_text(encoding="utf-8"))["the"]
    assert the["A00001"]["hkHet"] is True and the["A00001"]["hk"] == d2n(dt.date(2026, 11, 1))
    assert the["A00002"].get("hkHet") is None and the["A00002"]["hkMoLai"] is True and the["A00002"]["hk"] == d2n(dt.date(2026, 10, 1))
    assert "hkHet" not in the["A00003"] and "hkMoLai" not in the["A00003"]
    assert "hkHet" not in the["A00004"]  # đã có ngày bắt đầu thì không xét
    # không đọc được app ⇒ thẻ như cũ, không có ô này
    m.xuat(data, str(ra), None)
    the = json.loads((ra / "the-hoc-vien.json").read_text(encoding="utf-8"))["the"]
    assert not any("hkHet" in x or "hkMoLai" in x for x in the.values())


def test_gv_khong_kich_hoat_khoa(may):
    """19/12 thầy: "GV ko có quyền" kích hoạt khoá: Trợ lý, sửa hồ sơ điền ngày bắt đầu, tạo hồ sơ kèm ngày bắt đầu đều 403 tiếng Việt."""
    from app.ho_so import write

    c, db = may
    c.app.include_router(write.router)
    vai = {"r": "gv"}
    c.app.dependency_overrides[deps.current_user] = lambda: deps.Me("NS01", "Giả", vai["r"], "gv")
    eid = _eid(db)
    for duong in ("hoi-thoai", f"ho-so/{eid}/kiem", f"ho-so/{eid}/chot"):
        r = c.post("/api/tro-ly/kich-hoat/" + duong, headers=_h("NS01"), json={"sd": "2026-12-17", "conv": "1_2"})
        assert r.status_code == 403 and r.json()["detail"] == write.KHONG_KICH_HOAT_GV
    sua = {"fb": "HV giả A00001", "phone": "", "fullName": "", "studyPath": "", "course": "NLCB GRADE 1", "rd": iso(TD - 10), "sd": None, "note": ""}
    assert c.post(f"/api/enrollments/{eid}/check-edit", json={**sua, "sd": "2026-12-17"}).json()["error"] == write.KHONG_KICH_HOAT_GV
    assert c.patch(f"/api/enrollments/{eid}", json={**sua, "sd": "2026-12-17"}).status_code == 403
    assert c.patch(f"/api/enrollments/{eid}", json={**sua, "fb": "HV đổi tên"}).status_code == 200  # sửa chỗ khác vẫn được
    moi = {"regType": "first", "fb": "Khách giả", "gmail": "moi@example.com", "goi": "20W", "rd": iso(TD), "sd": iso(TD)}
    assert c.post("/api/enrollments/check", json=moi).json()["errors"]["sd"] == write.KHONG_KICH_HOAT_GV
    assert c.post("/api/enrollments", json=moi).status_code == 403
    assert c.post("/api/enrollments", json={**moi, "sd": None}).status_code == 200  # GV vẫn tạo hồ sơ phòng hờ, chưa kích hoạt
    vai["r"] = "cskh"
    assert c.patch(f"/api/enrollments/{eid}", json={**sua, "sd": "2026-12-17"}).status_code == 200
    assert db.get(M.Enrollment, eid).start_on == dt.date(2026, 12, 17)
    # BÍ THƯ chốt sau Uỷ ban lượt 34: khoá đã kích hoạt thì GV cũng không xoá, không đổi ngày bắt đầu
    vai["r"] = "gv"
    for sd in (None, "2026-12-18"):
        assert c.post(f"/api/enrollments/{eid}/check-edit", json={**sua, "sd": sd}).json()["error"] == write.KHONG_KICH_HOAT_GV
        r = c.patch(f"/api/enrollments/{eid}", json={**sua, "sd": sd})
        assert r.status_code == 403 and r.json()["detail"] == "GV không có quyền kích hoạt khoá học. Báo CSKH, Sales hoặc Quản lý kích hoạt."
    assert db.get(M.Enrollment, eid).start_on == dt.date(2026, 12, 17)
    assert c.patch(f"/api/enrollments/{eid}", json={**sua, "sd": "2026-12-17", "fb": "HV đổi tên lần 2"}).status_code == 200  # ô khác vẫn sửa
