"""19/12 SCT bản giao mục 10 (BÍ THƯ duyệt), thầy chốt: trả nốt + Tạm dừng – nợ học phí.

Thầy: "trả nốt đủ, ko trừ tiền. Và 14 ngày đó coi là gap, ko ai nợ ai cái gì" ⇒ mở lại thì hạn lùi đúng số ngày dừng,
không phải bảo lưu, không trừ 90 ngày; chỉ Quản lý bấm. Tên, Gmail, mã khoá đều giả; SQLite trong bộ nhớ.
"""
import datetime as dt
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models_all  # noqa: F401
from app.core import models as CM
from app.core.db import Base
from app.ho_so import don, models as M, nap_sheet, tra_not, views, write
from app.ho_so.engine import TAM_DUNG, World
from app.ho_so.rules import d2n, iso, n2d

NOW = dt.datetime(2026, 12, 19, 8, 0)
T = d2n(NOW.date())
SALES = SimpleNamespace(id="NS16", name="Sales giả", label="Sales giả · Sales", role="sales")
QL = SimpleNamespace(id="NS99", name="QL giả", label="QL giả · Quản lý", role="ql")
QL2 = SimpleNamespace(id="NS98", name="QL khác", label="QL khác · Quản lý", role="ql")
CSKH = SimpleNamespace(id="NS20", name="CSKH giả", label="CSKH giả · CSKH", role="cskh")


@pytest.fixture()
def db():
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    s = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    s.add(CM.Staff(id="NS01", name="Người giả", role="gv", login_code_hash="x"))
    nap_sheet.nap_moi(s, {"ngay": T, "maMax": 99, "gop": [], "hv": [], "pk": {}}, None, "gia.html", NOW)
    s.commit()
    yield s
    s.close()


def form(**kw):
    return {"regType": "first", "fb": "Khách giả", "gmail": "moi@example.com", "goi": "20W", "rd": iso(T - 20), "sd": None, **kw}


def tao(db, **kw):
    return write.create(write.NewIn(**form(**kw)), db, SALES, World(db, 1), T)


def dang_hoc(db, bat_dau=T - 10):
    """Hồ sơ đã học từ `bat_dau` (ghi thẳng ngày bắt đầu cho gọn)."""
    r = tao(db)
    e = db.scalar(select(M.Enrollment).where(M.Enrollment.code == r["code"]))
    e.start_on = n2d(bat_dau)
    db.commit()
    return e.id


def W(db):
    return World(db, 99)


def test_tao_ho_so_tra_mot_phan_luu_va_chi_sales_ql_xem(db):
    r = tao(db, daTra=1400000, conLai="1.400.000", hanTraNot="2027-01-18")
    t = db.get(M.TraNot, db.scalar(select(M.Enrollment.id).where(M.Enrollment.code == r["code"])))
    assert (t.da_tra, t.con_lai, t.han) == (1400000, 1400000, dt.date(2027, 1, 18))
    d = don.ds_don(db=db, _me=SALES)["ds"][0]
    assert d["traNot"] == {"daTra": 1400000, "conLai": 1400000, "han": "2027-01-18", "traDuAt": None, "traDuBy": None}
    sid = db.scalar(select(M.Enrollment.student_id))
    assert views.person_detail(db, W(db), sid, T, SALES.label, "sales")["enrollments"][0]["traNot"]["conLai"] == 1400000
    assert views.person_detail(db, W(db), sid, T, CSKH.label, "cskh")["enrollments"][0]["traNot"] is None
    nk = db.scalar(select(M.AuditLog.detail).where(M.AuditLog.action == "create"))
    assert "đã trả 1.400.000đ, còn lại 1.400.000đ, hạn trả nốt 18/01/2027" in nk


def test_tra_du_khong_ghi_va_sai_dang_bao_loi(db):
    tao(db)
    assert db.scalar(select(M.TraNot)) is None
    k = write.check_new(write.NewIn(**form(conLai=500000, hanTraNot="18/01/2027")), db, SALES, World(db, 1), T)
    assert k["errors"]["traNot"] == "Hạn trả nốt sai dạng ngày."
    k = write.check_new(write.NewIn(**form(conLai=500000)), db, SALES, World(db, 1), T)
    assert k["errors"]["traNot"] == "Thiếu hạn trả nốt."
    k = write.check_new(write.NewIn(**form(conLai="năm trăm", hanTraNot="2027-01-18")), db, SALES, World(db, 1), T)
    assert k["errors"]["traNot"] == "Còn lại phải là số đồng."


def test_tam_dung_la_khoang_trong_mo_lai_thi_han_lui_dung_so_ngay(db):
    eid = dang_hoc(db)
    het0 = World(db, 1).E[eid].end()
    r = tra_not.tam_dung(db, World(db, 2), World(db, 2).E[eid], QL, T, "chưa trả nốt")
    w = World(db, 3)
    h = w.E[eid]
    assert h.status(T)[0] == TAM_DUNG and h.end() == het0 and not h.running_on(T)
    m = tra_not.mo_lai(db, w, h, QL, T + 3)  # SCT: tạm dừng 16/12, mở lại 19/12 ⇒ 3 ngày
    assert m["soNgay"] == 3 and m["hetMoi"] == iso(het0 + 3)
    h = World(db, 4).E[eid]
    assert h.end() == het0 + 3 and h.status(T + 3)[0] != TAM_DUNG and h.running_on(T + 3)
    assert h.tla() == 0  # không phải bảo lưu, không trừ 90 ngày
    d = views.person_detail(db, World(db, 4), h.sid, T + 3, QL.label, "ql")
    assert any(x["text"] == f"Tạm dừng – nợ học phí từ {n2d(T):%d/%m/%Y} tới {n2d(T + 3):%d/%m/%Y} (3 ngày)" for x in d["timeline"])
    e = d["enrollments"][0]
    assert e["resUsed"] == 0 and e["tamDung"][0]["days"] == 3 and e["tamDung"][0]["tamBy"] == QL.label and e["tamDung"][0]["moBy"] == QL.label
    assert {"kind": "Tạm dừng – nợ học phí", "note": "hạn lùi đúng số ngày dừng", "days": 3} in e["bonusRows"]
    assert r["id"] == e["tamDung"][0]["id"]


def test_chi_quan_ly_bam(db):
    for me in (SALES, CSKH):
        with pytest.raises(HTTPException) as e:
            tra_not.ql(me=me)
        assert e.value.status_code == 403
    assert tra_not.ql(me=QL) is QL


def test_khong_tam_dung_khi_chua_hoc_dang_bao_luu_hay_dang_dung(db):
    r = tao(db)
    eid = db.scalar(select(M.Enrollment.id).where(M.Enrollment.code == r["code"]))
    with pytest.raises(HTTPException, match="chưa kích hoạt"):
        tra_not.tam_dung(db, World(db, 1), World(db, 1).E[eid], QL, T, "")
    eid = dang_hoc(db)
    db.add(M.Reservation(enrollment_id=eid, start_on=n2d(T - 2), end_on=n2d(T + 10), status="approved"))
    db.commit()
    with pytest.raises(HTTPException, match="đang bảo lưu"):
        tra_not.tam_dung(db, World(db, 2), World(db, 2).E[eid], QL, T, "")
    tra_not.tam_dung(db, World(db, 3), World(db, 3).E[eid], QL, T + 10, "")
    with pytest.raises(HTTPException, match="đang tạm dừng rồi"):
        tra_not.tam_dung(db, World(db, 4), World(db, 4).E[eid], QL, T + 11, "")


def test_hoan_tac_chi_nguoi_vua_bam(db):
    eid = dang_hoc(db)
    r = tra_not.tam_dung(db, World(db, 1), World(db, 1).E[eid], QL, T, "")
    with pytest.raises(HTTPException) as e:
        tra_not.hoan_tac(db, World(db, 2).E[eid], QL2, T, tra_not.HoanTacIn(id=r["id"], buoc="tam"))
    assert e.value.status_code == 409
    tra_not.mo_lai(db, World(db, 3), World(db, 3).E[eid], QL, T + 2)
    with pytest.raises(HTTPException, match="Hoàn tác lần mở lại trước"):
        tra_not.hoan_tac(db, World(db, 4).E[eid], QL, T + 2, tra_not.HoanTacIn(id=r["id"], buoc="tam"))
    tra_not.hoan_tac(db, World(db, 5).E[eid], QL, T + 2, tra_not.HoanTacIn(id=r["id"], buoc="mo"))
    assert World(db, 6).E[eid].status(T + 2)[0] == TAM_DUNG
    tra_not.hoan_tac(db, World(db, 7).E[eid], QL, T + 2, tra_not.HoanTacIn(id=r["id"], buoc="tam"))
    assert db.scalar(select(M.TamDungNo)) is None and World(db, 8).E[eid].tam == []


def test_video_khoa_khi_tam_dung_cap_lai_khi_mo(db):
    eid = dang_hoc(db)
    tra_not.tam_dung(db, World(db, 1), World(db, 1).E[eid], QL, T, "")
    w = World(db, 2)
    assert [x["k"] for x in w.video_today(T)["go"] if x["e"].id == eid] == [f"td{T}"]
    assert w.video_state(w.E[eid].sid, T) == "off"
    tra_not.mo_lai(db, w, w.E[eid], QL, T + 4)
    w = World(db, 3)
    assert [x["k"] for x in w.video_today(T + 4)["give"] if x["e"].id == eid] == [f"mtd{T}"]
    assert w.video_state(w.E[eid].sid, T + 4) == "on"


def test_dang_tam_dung_khong_nhac_het_han(db):
    eid = dang_hoc(db)
    het = World(db, 1).E[eid].end()
    tra_not.tam_dung(db, World(db, 1), World(db, 1).E[eid], QL, het - 8, "")
    w = World(db, 2)
    assert not [t for t in w.tasks_on(w.E[eid], het, het) if t["group"] == "khoa"]
    assert not [t for t in w.tasks_on(w.E[eid], het - 7, het - 7) if t["group"] == "khoa"]


def test_chinh_sach_mac_dinh_va_quan_ly_sua(db):
    assert {k: tra_not.xem_cai_dat(db=db, _me=SALES)[k] for k in ("hanNgay", "baoTruoc")} == {"hanNgay": 30, "baoTruoc": 3}
    c = tra_not.sua_cai_dat(tra_not.CaiDatIn(hanNgay=45, baoTruoc=5), db=db, me=QL, T=T)
    assert (c["hanNgay"], c["baoTruoc"], c["suaBy"]) == (45, 5, QL.label)
    assert "hạn 30 → 45 ngày, báo trước 3 → 5 ngày" in db.scalar(select(M.AuditLog.detail).where(M.AuditLog.action == "tra-not"))


def test_tro_ly_quan_ly_tam_dung_theo_ma(db):
    eid = dang_hoc(db)
    ma = World(db, 1).E[eid].code
    r = tra_not.tro_ly_tam_dung(tra_not.TroLyIn(ma=ma, viec="tam"), db=db, me=QL, w=World(db, 1), T=T)
    assert r["tu"] == iso(T)
    r = tra_not.tro_ly_tam_dung(tra_not.TroLyIn(ma=ma, viec="mo"), db=db, me=QL, w=World(db, 2), T=T + 14)
    assert r["soNgay"] == 14
    with pytest.raises(HTTPException) as e:
        tra_not.tro_ly_tam_dung(tra_not.TroLyIn(ma="A99999", viec="tam"), db=db, me=QL, w=World(db, 3), T=T)
    assert e.value.status_code == 404


def _co_tra_not(db):
    r = tao(db, daTra=1400000, conLai=1400000, hanTraNot="2027-01-18")
    eid = db.scalar(select(M.Enrollment.id).where(M.Enrollment.code == r["code"]))
    e = db.get(M.Enrollment, eid)
    e.start_on = n2d(T - 10)
    db.commit()
    return eid


def test_da_tra_du_con_lai_0_ghi_ai_luc_nao_va_hoan_tac(db):
    """BÍ THƯ chốt 19/12: trả đủ ⇒ Còn lại = 0, ghi ai và lúc nào; Hoàn tác đúng người."""
    eid = _co_tra_not(db)
    r = tra_not.tra_du_web(eid, db=db, me=SALES, w=World(db, 1), T=T)
    assert (r["conLai"], r["daTra"], r["dangTamDung"]) == (0, 2800000, False)
    tn = don.ds_don(db=db, _me=SALES)["ds"][0]["traNot"]
    assert tn["conLai"] == 0 and tn["traDuBy"] == SALES.label and tn["traDuAt"]
    with pytest.raises(HTTPException, match="đã trả đủ"):
        tra_not.tra_du_web(eid, db=db, me=QL, w=World(db, 2), T=T)
    with pytest.raises(HTTPException, match="không phải người vừa bấm"):
        tra_not.hoan_tac_tra_du_web(eid, db=db, me=QL, w=World(db, 3), T=T)
    tra_not.hoan_tac_tra_du_web(eid, db=db, me=SALES, w=World(db, 4), T=T)
    t = db.get(M.TraNot, eid)
    assert (t.da_tra, t.con_lai, t.tra_du_at) == (1400000, 1400000, None)
    assert any("đã trả đủ 1.400.000đ còn lại" in d for d in db.scalars(select(M.AuditLog.detail).where(M.AuditLog.action == "tra-not")))


def test_may_doi_soat_tra_du_khi_dang_tam_dung_khong_tu_mo_lai(db):
    eid = _co_tra_not(db)
    tra_not.tam_dung(db, World(db, 1), World(db, 1).E[eid], QL, T, "quá hạn")
    r = tra_not.tra_du(db, World(db, 2).E[eid], tra_not.MAY_ACB, T + 1, None)
    assert r["dangTamDung"] is True
    w = World(db, 3)
    assert w.E[eid].status(T + 1)[0] == TAM_DUNG  # không tự mở lại
    t = db.get(M.TraNot, eid)
    assert t.tra_du_by == "máy đối soát ACB" and t.con_lai == 0
    nk = db.scalar(select(M.AuditLog).where(M.AuditLog.detail.like("đã trả đủ%")))
    assert nk.actor == "máy đối soát ACB" and "chờ Quản lý mở lại" in nk.detail


def test_khong_co_tra_not_thi_404_va_cskh_khong_bam(db):
    eid = dang_hoc(db)
    with pytest.raises(HTTPException) as e:
        tra_not.tra_du_web(eid, db=db, me=QL, w=World(db, 1), T=T)
    assert e.value.status_code == 404
    with pytest.raises(HTTPException) as e:
        tra_not.sales_ql(me=CSKH)
    assert e.value.status_code == 403


def test_tro_ly_doc_trang_thai_tra_not_theo_ma(db):
    """SCT 19/12: Sales / Quản lý bấm trên web thì thẻ Trả nốt của Trợ lý đọc lại được, không treo."""
    eid = _co_tra_not(db)
    ma = World(db, 1).E[eid].code
    k = tra_not.trang_thai(db, World(db, 1), T, [ma, "A99999"])
    assert k["A99999"] is None
    assert k[ma] == {"coTraNot": True, "conLai": 1400000, "daTra": 1400000, "hanTraNot": "2027-01-18", "dangTamDung": False, "traDu": None, "tamDung": None, "moLaiCuoi": None,
                     "chanTamDung": ""}
    tra_not.tam_dung(db, World(db, 2), World(db, 2).E[eid], QL, T, "")
    tra_not.tra_du_web(eid, db=db, me=SALES, w=World(db, 3), T=T)
    k = tra_not.trang_thai(db, World(db, 4), T, [ma])[ma]
    assert k["conLai"] == 0 and k["dangTamDung"] is True and k["traDu"]["ai"] == SALES.label and k["traDu"]["luc"]
    # BÍ THƯ 20/12 (Uỷ ban VƯỚNG): ngày tạm dừng, người bấm thật (không "Máy"); mở lại thì có ngày, người mở
    td = k["tamDung"]
    assert td["tu"] == iso(T) and td["ai"] == QL.label and td["luc"] and k["moLaiCuoi"] is None and k["chanTamDung"] == "Khoá đang tạm dừng rồi."
    tra_not.mo_lai(db, World(db, 5), World(db, 5).E[eid], QL2, T + 3)
    k = tra_not.trang_thai(db, World(db, 6), T + 3, [ma])[ma]
    mo = k["moLaiCuoi"]
    assert k["tamDung"] is None and mo["tu"] == iso(T) and mo["den"] == iso(T + 3) and mo["soNgay"] == 3 and mo["ai"] == QL2.label and mo["luc"]
    assert mo["hetMoi"] == iso(World(db, 6).E[eid].end()) and k["chanTamDung"] == ""
