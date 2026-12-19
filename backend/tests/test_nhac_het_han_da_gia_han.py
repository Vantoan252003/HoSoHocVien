"""14/12 thầy: "Khâu NHẮC HẾT HẠN phải xem khoá mới hay ko -> phím tắt đẩy khác". Cùng luật, cùng chữ với Trợ lý (viec-cskh.test.mjs).

Tên, Gmail, mã khoá đều là giả; SQLite trong bộ nhớ. Chạy: .venv/bin/python -m pytest tests/test_nhac_het_han_da_gia_han.py
"""
import datetime as dt

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import app.models_all  # noqa: F401
from app.core.db import Base
from app.ho_so import nap_sheet
from app.ho_so.engine import World
from app.ho_so.kich_hoat import khong_dien
from app.ho_so.rules import d2n

NOW = dt.datetime(2027, 1, 1, 8, 0)
T = d2n(NOW.date())
DAI = 168  # gói 20W
DUOI = " Chưa có câu được duyệt cho trường hợp này, máy không điền câu mời gia hạn."


def hv(ma, gmail, het=None, rd=None, loai="Đăng ký"):
    sd = None if het is None else het - DAI
    return [ma, "HV giả " + ma, gmail, "20W", "NLCB GRADE 1", loai, rd if rd is not None else sd, sd, None, [], [], None, None, None, "", "", 10, None, "", "", "", ""]


def viec(*rows, sua=None):
    eng = create_engine("sqlite://")
    Base.metadata.create_all(eng)
    s = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    nap_sheet.nap_moi(s, {"ngay": T, "maMax": 99, "gop": [], "hv": list(rows), "pk": {}}, None, "gia.html", NOW)
    s.commit()
    w = World(s, 1)
    if sua:
        sua(w)
    return {v["enrollment"]["code"]: v["msg"] for v in w.task_list(T)["today"] if v["kind"] in ("l1", "l2")}


def don(code, ngay):
    def f(w):
        h = next(h for h in w.E.values() if h.code == code)
        w.has_sales = True
        w.sales_by_student[h.sid].append({"d": ngay, "seller": ""})
    return f


def test_chua_gia_han_thi_nhu_cu():
    m = viec(hv("A99031", "a@example.com", T), hv("A99032", "b@example.com", T + 7))
    assert m["A99031"]["noTemplate"] is None and m["A99032"]["noTemplate"] is None and "newCourse" not in m["A99032"]


def test_khoa_moi_chua_kich_hoat():
    m = viec(hv("A99001", "a@example.com", T + 7), hv("A99002", "a@example.com", rd=T - 5, loai="Gia hạn"),
             hv("A99003", "b@example.com", T), hv("A99004", "b@example.com", rd=T - 5, loai="Gia hạn"))
    assert m["A99001"]["noTemplate"] is None and m["A99001"]["newCourse"]["code"] == "A99002"  # nhắc 1: bộ câu khoá mới
    # 19/12 thầy duyệt (câu 13): nhắc 2 cũng điền, bằng ba tin CSKH thật (giao diện soạn từ newCourse2)
    assert m["A99003"]["noTemplate"] is None and "newCourse" not in m["A99003"]
    assert m["A99003"]["newCourse2"] == {"code": "A99004", "goi": "20W", "since": "2027-01-01", "sinceOld": True, "activateBy": "2027-07-01"}


def test_khoa_moi_da_co_ngay_bat_dau_thi_de_trong():
    m = viec(hv("A99016", "a@example.com", T + 7), hv("A99017", "a@example.com", T + 8 + DAI, rd=T - 5, loai="Gia hạn"))
    assert m["A99016"]["noTemplate"] == "Khoá mới A99017 đã có ngày bắt đầu 09/01/2027." + DUOI and "newCourse" not in m["A99016"]


def test_sales_da_chot_ma_chua_co_ho_so():
    m = viec(hv("A99041", "a@example.com", T + 7), sua=don("A99041", T - 12))["A99041"]
    assert m["noTemplate"] is None and m["newCourse"]["kieu"] == "B" and m["newCourse"]["activateBy"] == "2027-07-08" and m["newCourse"]["activateFrom"] == "2027-01-09"
    m = viec(hv("A99043", "a@example.com", T), sua=don("A99043", T - 12))["A99043"]
    assert m["noTemplate"] is None and m["newCourse2"] == {"code": "", "goi": "", "since": "2027-01-01", "sinceOld": True, "activateBy": "2027-07-01"}


@pytest.mark.parametrize("loai", ["l1", "l2"])
def test_chi_co_dau_hieu_pancake(loai):
    assert khong_dien(loai, True, None, None) == "Pancake có dấu hiệu học viên đã gia hạn, chưa có hồ sơ mới." + DUOI
    assert khong_dien(loai, False, None, None) == "" and khong_dien("bl", True, None, None) == ""


def test_nhac2_khoa_moi_dang_ky_sau_het_han_tinh_tu_ngay_dang_ky():
    m = viec(hv("A99051", "c@example.com", T), hv("A99052", "c@example.com", rd=T + 0, loai="Gia hạn"))["A99051"]
    assert m["newCourse2"]["sinceOld"] is True  # đăng ký đúng ngày hết hạn: mốc là ngày hết hạn khoá cũ
    assert khong_dien("l2", True, None, T) == ""  # Sales đã chốt, chưa có hồ sơ ⇒ điền ba tin, không để trống


def test_nhac_hoc_bo_tin_sales_da_gui(tmp_path, monkeypatch):
    """19/12 thầy (câu 17): Nhắc học bỏ tin Sales đã gửi lúc tạo hồ sơ; đủ 4 ⇒ không điền, ghi lý do."""
    import json

    from app.ho_so import tro_ly

    d = tmp_path / "ho-so-hoc-vien"
    d.mkdir()
    (tmp_path / "tao-ho-so").mkdir()
    dong = [
        {"batDau": True, "ma": "A99061", "soTin": 8},
        {"xong": True, "ma": "A99061", "da": [{"ma": "gtl1"}, {"ma": "gtl2a"}, {"ma": "gtl2b"}, {"ma": "gtl3"}, {"ma": "gtl4"}]},
        {"loi": "Pancake báo lỗi", "ma": "A99062", "da": [{"ma": "gtl1"}, {"ma": "gtl2a"}]},  # dừng giữa gtl2 ⇒ gtl2 chưa tính
        {"ma": "A99063", "da": [{"ma": "gtl1"}]},  # chưa xong ⇒ chưa tính
        # BÍ THƯ 19/12 (Uỷ ban lượt 30): "xong" mà gtl4 chỉ có mảnh gtl4b (tiện ích bỏ tin ảnh) ⇒ gtl4 chưa đủ mảnh, chưa tính
        {"xong": True, "ma": "A99064", "da": [{"ma": x} for x in ("gtl1", "gtl2a", "gtl2", "gtl2c", "gtl2d", "gtl3", "gtl4b")]},
    ]
    (tmp_path / "tao-ho-so" / "gui-tin.jsonl").write_text("\n".join(json.dumps(x) for x in dong) + "\nkhông phải json\n", encoding="utf-8")
    monkeypatch.setattr(tro_ly, "folder", lambda: d)
    assert tro_ly.tin_sales_da_gui("A99061") == {"gtl1", "gtl2", "gtl3", "gtl4"}
    assert tro_ly.tin_sales_da_gui("A99062") == {"gtl1"}
    assert tro_ly.tin_sales_da_gui("A99063") == set()
    assert tro_ly.tin_sales_da_gui("A99064") == {"gtl1", "gtl2", "gtl3"}
    assert tro_ly.du_manh(["gtl2a", "gtl2c", "gtl2d", "gtl4"]) == ["gtl4"]

    eng = create_engine("sqlite://")
    Base.metadata.create_all(eng)
    s = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    rows = [hv(m, m.lower() + "@example.com", T + DAI, rd=T - 5) for m in ("A99061", "A99062", "A99063")]
    nap_sheet.nap_moi(s, {"ngay": T, "maMax": 99, "gop": [], "hv": rows, "pk": {}}, None, "gia.html", NOW)
    s.commit()
    m = {v["enrollment"]["code"]: v["msg"] for v in World(s, 1).task_list(T)["today"] if v["kind"] == "hoc"}
    assert m["A99061"]["salesSent"] == ["gtl1", "gtl2", "gtl3", "gtl4"]
    assert m["A99061"]["noTemplate"] == "Sales đã gửi đủ bộ tài liệu lúc tạo hồ sơ, không cần gửi lại."
    assert m["A99062"]["salesSent"] == ["gtl1"] and not m["A99062"].get("noTemplate")
    assert m["A99063"]["salesSent"] == [] and not m["A99063"].get("noTemplate")


def test_con_ton_khong_roi_sau_7_ngay():
    """19/12 thầy chốt (câu 15) "Gập trong Còn tồn": việc chưa xong ở lại Còn tồn, quá 7 ngày thì gắn old; mốc 12/12/2026."""
    eng = create_engine("sqlite://")
    Base.metadata.create_all(eng)
    s = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    rows = [hv("A99071", "g@example.com", T - 3), hv("A99072", "h@example.com", T - 10), hv("A99073", "i@example.com", T - 25)]
    nap_sheet.nap_moi(s, {"ngay": T, "maMax": 99, "gop": [], "hv": rows, "pk": {}}, None, "gia.html", NOW)
    s.commit()
    ton = {(v["enrollment"]["code"], v["kind"]): v.get("old", False) for v in World(s, 1).task_list(T)["overdue"]}
    assert ton[("A99071", "l2")] is False  # 3 ngày: Còn tồn thường
    assert ton[("A99072", "l2")] is True and ton[("A99072", "l1")] is True  # 10 và 17 ngày: vẫn ở Còn tồn, nhóm Quá 7 ngày
    assert not any(k[0] == "A99073" for k in ton)  # hết hạn 07/12, trước mốc 12/12: không kéo về
