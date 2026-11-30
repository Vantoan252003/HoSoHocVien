"""Máy chủ API Hồ sơ học viên (chỉ API, giao diện nằm riêng ở frontend/).

Chạy thử:  uv run uvicorn app.main:app --reload --port 8000
Tài liệu API tự sinh: http://127.0.0.1:8000/docs
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .routers import auth, read, write

app = FastAPI(title="Hồ sơ học viên", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in get_settings().cors_origins.split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth.router)
app.include_router(read.router)
app.include_router(write.router)


@app.get("/api/health")
def health():
    return {"ok": True}
