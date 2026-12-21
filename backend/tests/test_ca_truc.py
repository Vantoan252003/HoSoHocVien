"""15/12: Trợ lý hỏi giờ này ai đang trực. Ca 0–3h thuộc ngày vận hành hôm trước. Tên bịa, không đọc sheet thật."""
import datetime as dt

from app.dang_ky_ca.ca_truc import ca_luc

LAM = {"GV A": {19, 20, 21, 22, 23, 0, 1}, "GV B": {8, 9, 10, 14}}
CK = {20: "GV A", 9: "GV B"}


def luc(ngay, gio, phut=0):
    return dt.datetime(2026, 12, ngay, gio, phut)


def test_lien_qua_nua_dem():
    x = ca_luc(LAM, CK, luc(16, 0, 30))
    assert [(a["ten"], a["tu"], a["den"]) for a in x] == [("GV A", "2026-12-15T19:00:00", "2026-12-16T02:00:00")]


def test_quang_dut_thi_tach():
    x = ca_luc(LAM, CK, luc(15, 9, 10))
    assert x == [{"ten": "GV B", "tu": "2026-12-15T08:00:00", "den": "2026-12-15T11:00:00", "check": True}]
    assert ca_luc(LAM, CK, luc(15, 12)) == []


def test_check_theo_gio():
    assert ca_luc(LAM, CK, luc(15, 20))[0]["check"] is True
    assert ca_luc(LAM, CK, luc(15, 21))[0]["check"] is False
