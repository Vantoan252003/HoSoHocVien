"""14/12 thầy: web chỉ hiện phiếu cuối khoá theo khung mới, không hiện phiếu khung cũ. Dữ liệu giả."""
from types import SimpleNamespace

from app.ho_so import tro_ly
from app.ho_so.engine import World


def test_chi_hien_phieu_khung_moi(monkeypatch):
    live = {"pd": {"A00001": {"xong": True, "trang": 3}, "A00002": {"xong": True, "trang": 2}}, "pm": {"A00001": {"trang": 1, "luc": 21, "thu": True}}}
    monkeypatch.setattr(tro_ly, "live", lambda: live)
    assert World.phieu(SimpleNamespace(code="A00001"), 0) == {"done": True, "code": "A00001-moi", "pages": 1, "test": True, "v": "21"}
    assert World.phieu(SimpleNamespace(code="A00002"), 0) is None  # chỉ có phiếu cũ ⇒ không hiện


def test_ten_file_phieu():
    for ten in ("A00001-moi-1.png", "A00001-1.png", "A00001 (12W)-moi-1.png", "A00001.pdf"):
        assert tro_ly.PHIEU_TEN.match(ten), ten
    for ten in ("moi.json", "ds.json", "../A00001-moi-1.png", "A00001-cu-1.png"):
        assert not tro_ly.PHIEU_TEN.match(ten), ten


def test_tra_bai_kem_thi_khong_co_phieu(monkeypatch):
    live = {"pd": {"A00001": {"xong": True, "kem": 1}}, "pm": {"A00001": {"trang": 2, "luc": 21}}}
    monkeypatch.setattr(tro_ly, "live", lambda: live)
    assert World.phieu(SimpleNamespace(code="A00001"), 0) == {"done": False, "code": "A00001", "none": True}
    assert World.tra_bai_kem(SimpleNamespace(code="A00001")) and not World.tra_bai_kem(SimpleNamespace(code="A00002"))
