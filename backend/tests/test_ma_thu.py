"""Ô "Bản thử: mã của từng người" (dữ liệu giả, không đụng MySQL)."""
from types import SimpleNamespace

from app.core import ma_thu


def test_doc_file_bo_dong_dau_va_dong_sai():
    chu = "Mã đăng nhập 6 số (giữ bí mật).\n\nNS01  Người Giả A     123457\nNS02  Người Giả  B  654322\nNS03  thiếu mã\n"
    assert ma_thu.doc_file(chu) == {"NS01": "123457", "NS02": "654322"}


def test_tat_thi_404(monkeypatch):
    import pytest
    from fastapi import HTTPException

    monkeypatch.setattr(ma_thu, "get_settings", lambda: SimpleNamespace(hien_ma_thu=False))
    req = SimpleNamespace(client=SimpleNamespace(host="127.0.0.1"))
    with pytest.raises(HTTPException) as e:
        ma_thu.ma_thu(req, db=None)
    assert e.value.status_code == 404


def test_may_khac_thi_404(monkeypatch):
    import pytest
    from fastapi import HTTPException

    monkeypatch.setattr(ma_thu, "get_settings", lambda: SimpleNamespace(hien_ma_thu=True))
    req = SimpleNamespace(client=SimpleNamespace(host="192.168.1.20"))
    with pytest.raises(HTTPException) as e:
        ma_thu.ma_thu(req, db=None)
    assert e.value.status_code == 404
