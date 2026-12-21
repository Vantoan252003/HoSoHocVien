"""15/12 thầy: tạo hồ sơ chỉ còn Tự học, Sửa bài, Đồng hành; gói 8W, 12W, 20W nghỉ hưu nhưng khoá cũ chạy như cũ.

"Gói 8-12-20W ngưng bán, nên ko hiển thị nữa. Giống như web lego, sản phẩm nghỉ hưu thì trên web tìm ko ra nữa, nhưng SEO search vẫn sẽ ra.
Tức là web vẫn phải duy trì bọn đấy cho đến khi chết hết hẳn. Nhưng module tạo hồ sơ giờ đây chỉ còn cho phép Tự học - Sửa bài - Đồng hành."
Giá, cách tính ngày của món mới: Quản lý điền trong bảng, không viết cứng. Dữ liệu giả, SQLite trong bộ nhớ (không đụng MySQL).
"""
import copy
import datetime as dt
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine, select, text
from sqlalchemy.orm import sessionmaker

import app.models_all  # noqa: F401
from app.core import models as CM
from app.core.db import Base
from app.core.models import AuditLog
from app.ho_so import models as M
from app.ho_so import nap_sheet, san_pham as S, views, write
from app.ho_so.checks import plain_end
from app.ho_so.engine import World
from app.ho_so.luat_goi import LUAT
from app.ho_so.rules import PACKAGES, d2n, iso

NOW = dt.datetime(2026, 12, 15, 8, 0)
N = d2n(dt.date(2026, 11, 1))
T = d2n(dt.date(2026, 12, 15))
QL = SimpleNamespace(id="NS01", label="Quản lý giả · NS01", role="ql")
SALES = SimpleNamespace(id="NS16", label="Sales giả · Sales", role="sales")
TEN = {k: LUAT["sap_mo"][k]["ten"] for k in ("TU_HOC", "SUA_BAI", "DONG_HANH")}


def hv(ma, gmail, goi):
    return [ma, "HV giả " + ma, gmail, goi, "NLCB GRADE 1", "Đăng ký", N, N, None, [], [], None, None, None, "", "", 10, None, "", "", "", ""]


SHEET = {"ngay": N + 40, "maMax": 99, "gop": [],
         "hv": [hv("A00001", "mot@gmail.com", "20W"), hv("A00002", "hai@gmail.com", "12W"), hv("A00003", "ba@gmail.com", "8W")],
         "pk": {m: ["Tên giả", 0, "LON", ["0900000000"], "conv-" + m] for m in ("A00001", "A00002", "A00003")}}


@pytest.fixture()
def db(tmp_path):
    eng = create_engine("sqlite://")
    Base.metadata.create_all(eng)
    s = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    s.add(CM.Staff(id="NS01", name="Người giả", role="gv", login_code_hash="x"))
    nap_sheet.nap_moi(s, copy.deepcopy(SHEET), None, "gia.html", NOW)
    S.nap_ban_dau(s, tmp_path / "khong-co.json")
    s.commit()
    yield s
    s.close()


def luu(db, **kw):
    return S.luu(S.SanPhamIn(**kw), db, QL, T)


def sp(db, ten):
    return db.scalar(select(S.Product).where(S.Product.name == ten))


def ban(db):
    return S.dang_ban(db, QL)


CU = ("20W", "12W", "8W")


def nghi_huu_ca_ba(db):
    for g in CU:
        luu(db, id=sp(db, g).id, kind="goi", active=False)


def form(**kw):
    return {"regType": "first", "fb": "Khách giả", "gmail": "moi@gmail.com", "goi": "20W", "rd": iso(T), "sd": iso(T + 1), **kw}


def tao(db, rev, **kw):
    return write.create(write.NewIn(**form(**kw)), db, SALES, World(db, rev), T)


# ---- bảng Sản phẩm & giá
def test_ba_mon_tao_san_mot_lan_chua_gia_chua_cach_tinh_ngay(db, tmp_path):
    assert [(m["ten"], m["gia"], m["goi"], m["tagDH"]) for m in ban(db)["mon"]] == [
        (TEN["TU_HOC"], None, None, False), (TEN["SUA_BAI"], None, None, False), (TEN["DONG_HANH"], None, None, True)]
    luu(db, id=sp(db, TEN["TU_HOC"]).id, kind="mon", name="Tự học (đổi tên)")
    for _ in range(2):  # bật lại máy: không tạo lại, không trùng
        S.nap_ban_dau(db, tmp_path / "khong-co.json")
    assert [m["ten"] for m in ban(db)["mon"]] == ["Tự học (đổi tên)", TEN["SUA_BAI"], TEN["DONG_HANH"]]
    assert sum("Tạo sẵn các món" in x.detail for x in db.scalars(select(AuditLog))) == 1


def test_bang_cu_chua_co_cot_tag_thi_them_cot_giu_du_lieu(tmp_path):
    eng = create_engine("sqlite://")
    Base.metadata.create_all(eng)
    s = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    s.execute(text("DROP TABLE products"))  # bảng như bản 14/12, chưa có cột tag
    s.execute(text("CREATE TABLE products (id INTEGER PRIMARY KEY, kind VARCHAR(8), name VARCHAR(60), package_code VARCHAR(4), price INTEGER,"
                   " book_price INTEGER, books JSON, active BOOLEAN, sort SMALLINT, updated_at DATETIME, updated_by VARCHAR(80))"))
    s.execute(text("INSERT INTO products (kind, name, package_code, price, active, sort, updated_by) VALUES ('goi', '20W', '20W', 2800, 1, 0, '')"))
    s.commit()
    S.nap_ban_dau(s, tmp_path / "khong-co.json")
    S.nap_ban_dau(s, tmp_path / "khong-co.json")  # chạy lại không lỗi
    assert ban(s)["goi"][0] == {"ma": "20W", "gia": 2800} and ban(s)["mon"][2]["tagDH"] is True
    s.close()


def test_quan_ly_chon_cach_tinh_ngay_gia_va_tag_co_nhat_ky(db):
    i = sp(db, TEN["DONG_HANH"]).id
    luu(db, id=i, kind="mon", name=TEN["DONG_HANH"], package="20W", price=3000, tagDH=True)
    luu(db, id=i, kind="mon", name=TEN["DONG_HANH"], package="20W", price=3000, tagDH=False)
    nk = [x.detail for x in db.scalars(select(AuditLog).where(AuditLog.actor == QL.label))]
    assert nk == [f"Gói {TEN['DONG_HANH']}: chưa chọn cách tính ngày → tính ngày theo 20W, giá chưa có giá → 3.000đ",
                  f"Gói {TEN['DONG_HANH']}: bỏ gắn tag Đồng hành"]
    with pytest.raises(HTTPException) as e:
        luu(db, id=i, kind="mon", name=TEN["DONG_HANH"], package="99W")
    assert "luật gói" in e.value.detail
    luu(db, kind="mon", name="Món thêm", tagDH=True)
    assert ban(db)["mon"][-1] == {"id": sp(db, "Món thêm").id, "ten": "Món thêm", "gia": None, "goi": None, "tagDH": True}


def test_nghi_huu_an_khoi_bang_gia_sales_nhung_luat_goi_giu_nguyen(db):
    truoc = copy.deepcopy(PACKAGES)
    nghi_huu_ca_ba(db)
    moi = [g for g in PACKAGES if g not in CU]  # DH, TH (15/12): chưa món nào bán thì vẫn hiện như gói
    assert [g["ma"] for g in ban(db)["goi"]] == moi and ban(db)["goiMoi"] == moi
    assert PACKAGES == truoc  # luật tính ngày của khoá cũ không đổi
    assert [x["name"] for x in S.xem(db, QL)["items"] if x["kind"] == "goi"][:3] == list(CU)  # Quản lý vẫn thấy để bán lại
    luu(db, id=sp(db, TEN["SUA_BAI"]).id, kind="mon", name=TEN["SUA_BAI"], package="20W")
    assert ban(db)["goiMoi"] == ["20W", *moi] and [g["ma"] for g in ban(db)["goi"]] == moi


# ---- tạo hồ sơ
def test_ho_so_moi_khong_chon_duoc_goi_nghi_huu(db):
    nghi_huu_ca_ba(db)
    for goi in ("20W", "12W", "8W"):
        assert write.check_new(write.NewIn(**form(goi=goi)), db, SALES, World(db, 1), T)["errors"]["goi"].startswith("Gói này đã nghỉ hưu")
    with pytest.raises(HTTPException) as e:
        tao(db, 1, goi="8W")
    assert e.value.status_code == 422
    cu = db.scalar(select(M.Enrollment).where(M.Enrollment.code == "A00001"))
    with pytest.raises(HTTPException):  # gia hạn cũng là bán mới
        tao(db, 1, regType="renewal", previousId=cu.id, gmail="mot@gmail.com", goi="20W")


def test_chon_mon_thi_ghi_goi_mon_do_tinh_ngay_va_ghi_ten_mon(db):
    nghi_huu_ca_ba(db)
    mon = sp(db, TEN["DONG_HANH"])
    assert write.check_new(write.NewIn(**form(mon=mon.id)), db, SALES, World(db, 1), T)["errors"]["goi"] == "Gói này chưa chọn cách tính ngày."
    luu(db, id=mon.id, kind="mon", name=mon.name, package="20W", tagDH=True)
    r = tao(db, 1, mon=mon.id)
    h = World(db, 2).by_code[r["code"]]
    assert h.goi == "20W" and h.end() == plain_end("20W", T + 1)
    assert any(f"gói {mon.name}" in x.detail for x in db.scalars(select(AuditLog).where(AuditLog.action == "create")))
    with pytest.raises(HTTPException):  # gửi mã gói khác với món
        tao(db, 2, mon=mon.id, goi="8W", gmail="khac@gmail.com")
    luu(db, id=mon.id, kind="mon", name=mon.name, package="20W", tagDH=True, active=False)
    assert write.check_new(write.NewIn(**form(mon=mon.id, gmail="x@gmail.com")), db, SALES, World(db, 3), T)["errors"]["goi"] == "Gói này không còn bán."


def test_chua_ai_cho_nghi_huu_thi_tao_ho_so_nhu_cu(db):
    for goi in PACKAGES:
        assert "goi" not in write.check_new(write.NewIn(**form(goi=goi)), db, SALES, World(db, 1), T)["errors"]


# ---- khoá cũ vẫn chạy như cũ
def test_khoa_cu_goi_nghi_huu_van_tinh_ngay_tra_cuu_loc_nhu_cu(db):
    w = World(db, 1)
    truoc = {h.code: (h.goi, h.end(), h.status(T)) for h in w.E.values()}
    loc = {g: [r["code"] for r in views.people_list(w, T, {"goi": g})["rows"]] for g in CU}
    nghi_huu_ca_ba(db)
    w = World(db, 2)
    assert {h.code: (h.goi, h.end(), h.status(T)) for h in w.E.values()} == truoc
    assert {g: [r["code"] for r in views.people_list(w, T, {"goi": g})["rows"]] for g in CU} == loc
    assert loc == {"20W": ["A00001"], "12W": ["A00002"], "8W": ["A00003"]}
    assert [h.code for h in w.search("A00003")] == ["A00003"]


# ---- lời thầy 15/12: giá, mã DH, TH, nghỉ hưu (lệnh nạp một lần scripts/nap_mon.py)
CFG = {"ghi": "lời thầy 15/12", "nghi_huu": list(CU),
       "mon": [{"ten": TEN["TU_HOC"], "goi": "TH", "gia": 800}, {"ten": TEN["SUA_BAI"], "goi": "20W", "gia": 2800}, {"ten": TEN["DONG_HANH"], "goi": "DH", "gia": 4900}]}


def test_lenh_nap_mon_ghi_gia_tinh_ngay_nghi_huu_co_nhat_ky(db):
    from scripts import nap_mon

    assert nap_mon.lam(db, CFG, T, nghi_huu=True)[-1] == "Gói 8W: cho nghỉ hưu"
    b = ban(db)
    assert [(m["ten"], m["goi"], m["gia"], m["tagDH"]) for m in b["mon"]] == [
        (TEN["TU_HOC"], "TH", 800, False), (TEN["SUA_BAI"], "20W", 2800, False), (TEN["DONG_HANH"], "DH", 4900, True)]
    assert b["goi"] == [] and set(b["goiMoi"]) == {"20W", "DH", "TH"}  # gói bán qua món thì không hiện riêng
    nk = [x for x in db.scalars(select(AuditLog).where(AuditLog.action == "san-pham", AuditLog.actor == "máy · lời thầy 15/12"))]
    assert len(nk) == 6 and "giá chưa có giá → 4.900đ" in nk[2].detail and "khoá cũ vẫn chạy như cũ" in nk[-1].detail
    assert set(nap_mon.lam(db, CFG, T, nghi_huu=True)) == {f"Gói {m['ten']}: không đổi" for m in CFG["mon"]} | {f"Gói {g}: đã nghỉ hưu từ trước" for g in CU}


def test_lenh_nap_mon_doi_ten_goi_theo_ten_cu_co_nhat_ky(db):
    """15/12 thầy: "đừng gọi chương trình, gọi là Gói"; "khoá" chỉ cho khoá có mã ⇒ đổi tên ba gói, giữ id, giá, tag."""
    from scripts import nap_mon

    nap_mon.lam(db, CFG, T)
    id_cu = {m["ten"]: m["id"] for m in ban(db)["mon"]}
    moi = {"ghi": "lời thầy 15/12 (Gói)", "mon": [dict(m, ten="Mới " + m["ten"], ten_cu=m["ten"]) for m in CFG["mon"]]}
    assert nap_mon.lam(db, moi, T) == [f"Gói Mới {m['ten']}: đã ghi" for m in CFG["mon"]]
    b = ban(db)["mon"]
    assert [(m["id"], m["ten"], m["tagDH"]) for m in b] == [(id_cu[m["ten"]], "Mới " + m["ten"], m["ten"] == TEN["DONG_HANH"]) for m in CFG["mon"]]
    nk = [x.detail for x in db.scalars(select(AuditLog).where(AuditLog.actor == "máy · lời thầy 15/12 (Gói)"))]
    assert len(nk) == 3 and all("đổi tên từ" in x for x in nk)
    assert nap_mon.lam(db, moi, T) == [f"Gói Mới {m['ten']}: không đổi" for m in CFG["mon"]]  # chạy lại: tìm theo tên mới


def test_lenh_nap_mon_thieu_mon_hay_goi_thi_khong_ghi_gi(db):
    from scripts import nap_mon

    truoc = ban(db)
    for x in ({"ten": "Món không có", "goi": "DH", "gia": 1}, {"ten": TEN["TU_HOC"], "goi": "99W", "gia": 1}):
        with pytest.raises(SystemExit):
            nap_mon.lam(db, {**CFG, "mon": [*CFG["mon"], x]}, T, nghi_huu=True)
        assert ban(db) == truoc


def test_ho_so_dong_hanh_tu_hoc_tinh_ngay_bao_luu_loc_theo_ma_moi(db):
    from scripts import nap_mon
    from app.ho_so.checks import res_block

    nap_mon.lam(db, CFG, T, nghi_huu=True)
    assert {"DH", "TH"} <= set(db.scalars(select(M.Package.code)))  # khoá ngoại của hồ sơ
    dh, th = sp(db, TEN["DONG_HANH"]), sp(db, TEN["TU_HOC"])
    a = tao(db, 1, mon=dh.id, goi="DH", gmail="dh@gmail.com", sd=iso(T))
    b = tao(db, 2, mon=th.id, goi="TH", gmail="th@gmail.com", sd=iso(T))
    w = World(db, 3)
    ha, hb = w.by_code[a["code"]], w.by_code[b["code"]]
    assert (ha.goi, ha.end(), hb.goi, hb.end()) == ("DH", T + 168, "TH", T + 168)
    assert res_block(ha, T) is None and "Chỉ gói 20W, DH được bảo lưu" in res_block(hb, T)
    assert [r["code"] for r in views.people_list(w, T, {"goi": "DH"})["rows"]] == [a["code"]]
    assert "TH" in views.people_list(w, T, {})["packages"]
