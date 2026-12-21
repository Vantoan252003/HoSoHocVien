"""Uỷ ban kiểm tra 15/12: một kiểu viết dải giờ ("16–22h", như tên ca), giờ gửi lịch có ngày."""
import datetime as dt

from app.dang_ky_ca.api import luc_txt
from app.dang_ky_ca.luat import khoang_gio


def test_dai_gio_cung_kieu_ten_ca():
    assert khoang_gio([16, 17, 18]) == "16–19h"
    assert khoang_gio([20, 21, 22, 23]) == "20–24h"
    assert khoang_gio([16, 17, 0, 1]) == "16–18h, 0–2h"
    assert khoang_gio([23, 0]) == "23–1h"


def test_luc_gui_co_ngay():
    nay = dt.date(2026, 12, 15)
    assert luc_txt(dt.datetime(2026, 12, 15, 9, 5), nay) == "Hôm nay 09:05"
    assert luc_txt(dt.datetime(2026, 12, 12, 21, 0), nay) == "12/12 21:00"
    assert luc_txt(None, nay) == ""
