"""13/12: cửa POST /api/auth/tro-ly cho máy chủ Trợ lý xin phiên Tạo hồ sơ (dữ liệu giả, không đụng MySQL)."""
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.core import auth

KHOA = "k" * 64


class DbGia:
    def __init__(self, staff):
        self.staff, self.them, self.xong = staff, [], False

    def get(self, _model, key):
        return self.staff.get(key)

    def add(self, x):
        self.them.append(x)

    def commit(self):
        self.xong = True


def req(khoa, host="127.0.0.1"):
    return SimpleNamespace(headers={"x-tro-ly-khoa": khoa} if khoa is not None else {}, client=SimpleNamespace(host=host))


def nguoi(role, active=True):
    return SimpleNamespace(id="NS16", name="Sales 1", role=role, active=active)


@pytest.fixture(autouse=True)
def co_khoa(monkeypatch):
    monkeypatch.setattr(auth, "khoa_tro_ly", lambda: KHOA)
    monkeypatch.setattr(auth, "get_settings", lambda: SimpleNamespace(session_hours=12))


@pytest.mark.parametrize("gui", [None, "", "sai" * 20])
def test_thieu_hoac_sai_khoa_thi_403(gui):
    db = DbGia({"NS16": nguoi("sales")})
    with pytest.raises(HTTPException) as e:
        auth.login_tro_ly(auth.TroLyIn(staffId="NS16"), req(gui), db)
    assert e.value.status_code == 403 and not db.them


def test_khong_co_file_khoa_thi_tat(monkeypatch):
    monkeypatch.setattr(auth, "khoa_tro_ly", lambda: None)
    with pytest.raises(HTTPException) as e:
        auth.login_tro_ly(auth.TroLyIn(staffId="NS16"), req(KHOA), DbGia({"NS16": nguoi("sales")}))
    assert e.value.status_code == 403


@pytest.mark.parametrize("p", [nguoi("gv"), nguoi("cskh"), nguoi("sales", active=False), None])
def test_chi_sales_ql_dang_dung(p):
    db = DbGia({"NS16": p} if p else {})
    with pytest.raises(HTTPException) as e:
        auth.login_tro_ly(auth.TroLyIn(staffId="NS16"), req(KHOA), db)
    assert e.value.status_code == 403 and not db.them


@pytest.mark.parametrize("role", ["sales", "ql"])
def test_dung_khoa_dung_vai_thi_cap_phien_dung_nguoi(role):
    db = DbGia({"NS16": nguoi(role)})
    r = auth.login_tro_ly(auth.TroLyIn(staffId="NS16"), req(KHOA), db)
    assert r["user"]["id"] == "NS16" and len(r["token"]) > 20 and db.xong
    phien = [x for x in db.them if isinstance(x, auth.M.AuthSession)]
    assert len(phien) == 1 and phien[0].staff_id == "NS16" and phien[0].token_hash != r["token"]


def test_may_khac_thi_403_du_dung_khoa():
    db = DbGia({"NS16": nguoi("sales")})
    with pytest.raises(HTTPException) as e:
        auth.login_tro_ly(auth.TroLyIn(staffId="NS16"), req(KHOA, host="192.168.1.20"), db)
    assert e.value.status_code == 403 and not db.them


def test_phien_ngan_va_co_nhat_ky_khong_ghi_khoa():
    import datetime as dt
    db = DbGia({"NS16": nguoi("sales")})
    auth.login_tro_ly(auth.TroLyIn(staffId="NS16"), req(KHOA), db)
    phien = next(x for x in db.them if isinstance(x, auth.M.AuthSession))
    assert phien.expires_at - dt.datetime.now() <= dt.timedelta(hours=2, seconds=5)
    nk = [x for x in db.them if isinstance(x, auth.M.AuditLog)]
    assert len(nk) == 1 and KHOA not in nk[0].detail and "Trợ lý" in nk[0].detail
