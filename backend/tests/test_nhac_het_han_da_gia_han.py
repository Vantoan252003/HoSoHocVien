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
    assert m["A99003"]["noTemplate"] == "Đã có khoá mới A99004, chưa kích hoạt." + DUOI  # nhắc 2: để trống


def test_khoa_moi_da_co_ngay_bat_dau_thi_de_trong():
    m = viec(hv("A99016", "a@example.com", T + 7), hv("A99017", "a@example.com", T + 8 + DAI, rd=T - 5, loai="Gia hạn"))
    assert m["A99016"]["noTemplate"] == "Khoá mới A99017 đã có ngày bắt đầu 09/01/2027." + DUOI and "newCourse" not in m["A99016"]


def test_sales_da_chot_ma_chua_co_ho_so():
    m = viec(hv("A99041", "a@example.com", T + 7), sua=don("A99041", T - 12))["A99041"]
    assert m["noTemplate"] is None and m["newCourse"]["kieu"] == "B" and m["newCourse"]["activateBy"] == "2027-07-08" and m["newCourse"]["activateFrom"] == "2027-01-09"
    m = viec(hv("A99043", "a@example.com", T), sua=don("A99043", T - 12))["A99043"]
    assert m["noTemplate"] == "Sales đã chốt gia hạn ngày 20/12, chưa có hồ sơ mới." + DUOI


@pytest.mark.parametrize("loai", ["l1", "l2"])
def test_chi_co_dau_hieu_pancake(loai):
    assert khong_dien(loai, True, None, None) == "Pancake có dấu hiệu học viên đã gia hạn, chưa có hồ sơ mới." + DUOI
    assert khong_dien(loai, False, None, None) == "" and khong_dien("bl", True, None, None) == ""
