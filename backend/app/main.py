"""Máy chủ API (chỉ API, giao diện nằm riêng ở frontend/).

Gồm các phần, mỗi phần một thư mục:
  core/   dùng chung: đăng nhập, nhân sự & mã, nhật ký, dải thông báo
  ho_so/  Hồ sơ học viên
  dang_ky_ca/  Đăng ký ca
  giam_doc/  Khung Giám đốc (chỉ đọc)

Chạy thử:  uv run uvicorn app.main:app --reload --port 8000
Tài liệu API tự sinh: http://127.0.0.1:8000/docs
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .core import auth, ma_thu, staff
from . import models_all  # noqa: F401  (nạp đủ bảng)
from .core.config import get_settings
from .core.db import Base, SessionLocal, engine
from .dang_ky_ca import api as dang_ky_ca_api
from .dang_ky_ca import ca_truc as dang_ky_ca_truc
from .dang_ky_ca import so_cai as dang_ky_ca_so_cai
from .dang_ky_ca import them as dang_ky_ca_them
from .giam_doc import api as giam_doc_api
from .ho_so import bao_luu_tro_ly
from .ho_so import kich_hoat_tro_ly
from .ho_so import read as ho_so_read
from .ho_so import san_pham
from .ho_so import write as ho_so_write



@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Tạo bảng còn thiếu (vd bảng mới của Đăng ký ca). Không xoá, không sửa bảng đã có.
    try:
        Base.metadata.create_all(engine, checkfirst=True)
    except Exception:  # noqa: BLE001 — không tạo được bảng thì vẫn chạy phần đã có
        logging.getLogger(__name__).exception("Không tạo được bảng còn thiếu")
    try:
        with SessionLocal() as db:
            san_pham.nap_ban_dau(db)
    except Exception:  # noqa: BLE001
        logging.getLogger(__name__).exception("Không nạp được bảng sản phẩm ban đầu")
    yield


app = FastAPI(title="Hồ sơ học viên · Đăng ký ca", version="1.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in get_settings().cors_origins.split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth.router)
app.include_router(ma_thu.router)
app.include_router(staff.router)
app.include_router(ho_so_read.router)
app.include_router(ho_so_write.router)
app.include_router(bao_luu_tro_ly.router)
app.include_router(kich_hoat_tro_ly.router)
app.include_router(san_pham.router)
app.include_router(dang_ky_ca_api.router)
app.include_router(dang_ky_ca_them.router)
app.include_router(dang_ky_ca_truc.router)
app.include_router(dang_ky_ca_so_cai.router)
app.include_router(giam_doc_api.router)
app.include_router(giam_doc_api.kin)


@app.get("/api/health")
def health():
    return {"ok": True}
