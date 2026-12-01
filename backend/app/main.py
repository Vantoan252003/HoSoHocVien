"""Máy chủ API (chỉ API, giao diện nằm riêng ở frontend/).

Gồm các phần, mỗi phần một thư mục:
  core/   dùng chung: đăng nhập, nhân sự & mã, nhật ký, dải thông báo
  ho_so/  Hồ sơ học viên

Chạy thử:  uv run uvicorn app.main:app --reload --port 8000
Tài liệu API tự sinh: http://127.0.0.1:8000/docs
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .core import auth, staff
from .core.config import get_settings
from .ho_so import read as ho_so_read
from .ho_so import write as ho_so_write

app = FastAPI(title="Hồ sơ học viên · Đăng ký ca", version="1.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in get_settings().cors_origins.split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth.router)
app.include_router(staff.router)
app.include_router(ho_so_read.router)
app.include_router(ho_so_write.router)


@app.get("/api/health")
def health():
    return {"ok": True}
