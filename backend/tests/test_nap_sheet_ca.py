"""19/12: sheet Đăng ký ca tải về mỗi sáng được nạp lại vào ca-that (trước chỉ nạp tay, dừng ở 01/12).
SQLite trong bộ nhớ, file giả, không đọc sheet thật."""
import datetime as dt
import os
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import app.models_all  # noqa: E402,F401
from app.core.db import Base  # noqa: E402
from app.dang_ky_ca import models as CA  # noqa: E402
from scripts import nap_ca, nap_lai  # noqa: E402


@pytest.fixture()
def may(tmp_path, monkeypatch):
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    S = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)
    monkeypatch.setattr(nap_lai, "SessionLocal", S)
    (tmp_path / "sheet-tai-ve").mkdir()
    goi = []

    def gia(db, path):
        goi.append(os.path.basename(path))
        if "HONG" in path:
            raise SystemExit("Không thấy tab Tháng 112026 trong file sheet")
        db.merge(CA.CaNguon(ten="ca-that", data={"nguon": os.path.basename(path)}, nap_luc=dt.datetime.now()))
        return "Sheet Đăng ký ca: giả"

    monkeypatch.setattr(nap_ca, "nap_ca_that", gia)
    return SimpleNamespace(tro_ly_dir=str(tmp_path)), tmp_path / "sheet-tai-ve", S, goi


def file(thu_muc, ten, cu=600):
    f = thu_muc / ten
    f.write_bytes(b"x")
    t = dt.datetime.now().timestamp() - cu
    os.utime(f, (t, t))
    return f


def test_nap_file_moi_mot_lan(may):
    st, d, S, goi = may
    file(d, "DANG-KY-CA_202612180013.xlsx")
    file(d, "DANG-KY-CA_202612190028.xlsx")
    nap_lai.nap_sheet_ca(st)
    nap_lai.nap_sheet_ca(st)
    assert goi == ["DANG-KY-CA_202612190028.xlsx"]
    assert S().get(CA.CaNguon, "ca-that").data["nguon"] == "DANG-KY-CA_202612190028.xlsx"


def test_file_vua_ghi_doi_luot_sau(may):
    st, d, _, goi = may
    file(d, "DANG-KY-CA_202612190028.xlsx", cu=10)
    nap_lai.nap_sheet_ca(st)
    assert goi == []


def test_file_hong_giu_ban_cu_khong_thu_lai(may):
    st, d, S, goi = may
    file(d, "DANG-KY-CA_202612180013.xlsx")
    nap_lai.nap_sheet_ca(st)
    file(d, "DANG-KY-CA_202612190028-HONG.xlsx")
    nap_lai.nap_sheet_ca(st)
    nap_lai.nap_sheet_ca(st)
    assert goi == ["DANG-KY-CA_202612180013.xlsx", "DANG-KY-CA_202612190028-HONG.xlsx"]
    assert S().get(CA.CaNguon, "ca-that").data["nguon"] == "DANG-KY-CA_202612180013.xlsx"
