"""Bảng dùng chung cho mọi công cụ (Hồ sơ học viên, Đăng ký ca): nhân sự, đăng nhập, nhật ký.

  - staff:          mỗi người một mã nhân sự cố định (NS01…), vai ở từng công cụ, mã đăng nhập đã băm
  - auth_sessions:  phiên đăng nhập (một lần nhập mã, dùng cho cả hai công cụ)
  - login_attempts: đếm số lần nhập sai mã để khoá tạm
  - audit_log:      nhật ký mọi lần tạo/sửa/xoá (ai, lúc nào, việc gì)
  - staff_ava:      ava mỗi người tự chọn (hiện ở cả hai công cụ)
"""
from __future__ import annotations

import datetime as dt

from sqlalchemy import JSON, Boolean, Date, DateTime, Enum, ForeignKey, Integer, SmallInteger, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base

# 19/12 thầy: mở sẵn vai Vận đơn (vd) và Kế toán (kt). Giao diện riêng đang làm; hai vai này không xem được Hồ sơ hay Đăng ký ca.
ROLE = Enum("gv", "cskh", "sales", "ql", "vd", "kt", name="role")
VAI_RIENG = {"vd": "Vận đơn", "kt": "Kế toán"}  # đăng nhập được, chỉ thấy trang "Giao diện riêng đang làm"


def _now() -> dt.datetime:
    return dt.datetime.now()


# ---------------------------------------------------------------- Nhân sự
class Staff(Base):
    __tablename__ = "staff"
    id: Mapped[str] = mapped_column(String(8), primary_key=True)  # NS01, cố định, ghi vào nhật ký
    name: Mapped[str] = mapped_column(String(60), unique=True)
    short_name: Mapped[str | None] = mapped_column(String(30))
    role: Mapped[str | None] = mapped_column(ROLE)  # vai ở Hồ sơ học viên
    shift_role: Mapped[str | None] = mapped_column(String(10))  # vai ở Đăng ký ca
    assistant_role: Mapped[str | None] = mapped_column(String(10))  # vai ở khung Trợ lý
    login_code_hash: Mapped[str] = mapped_column(String(200))  # chỉ lưu bản băm
    failed_logins: Mapped[int] = mapped_column(SmallInteger, default=0)
    locked_until: Mapped[dt.datetime | None] = mapped_column(DateTime)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    sort: Mapped[int] = mapped_column(SmallInteger, default=0)


class AuthSession(Base):
    __tablename__ = "auth_sessions"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    staff_id: Mapped[str] = mapped_column(ForeignKey("staff.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)
    expires_at: Mapped[dt.datetime] = mapped_column(DateTime)


class LoginAttempt(Base):
    """Đếm số lần nhập sai mã (theo địa chỉ máy), để khoá tạm 15 phút."""

    __tablename__ = "login_attempts"
    client: Mapped[str] = mapped_column(String(64), primary_key=True)
    fails: Mapped[int] = mapped_column(SmallInteger, default=0)
    locked_until: Mapped[dt.datetime | None] = mapped_column(DateTime)


class AuditLog(Base):
    """Nhật ký: mọi lần tạo/sửa/xoá đều ghi lại (ai, lúc nào, mã nào)."""

    __tablename__ = "audit_log"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now, index=True)
    day: Mapped[dt.date] = mapped_column(Date)  # "hôm nay" của web lúc làm
    actor: Mapped[str] = mapped_column(String(80))
    enrollment_code: Mapped[str] = mapped_column(String(20), default="", index=True)
    action: Mapped[str] = mapped_column(String(40))
    detail: Mapped[str] = mapped_column(Text)


class StaffAva(Base):
    """Ava tự chọn: {kieu, p, m, nen} (kiểu DiceBear) hoặc {gt, da, toc, mtoc, mat, mt, nen} (kiểu Cơ bản)."""

    __tablename__ = "staff_ava"
    staff_id: Mapped[str] = mapped_column(ForeignKey("staff.id", ondelete="CASCADE"), primary_key=True)
    cfg: Mapped[dict] = mapped_column(JSON)
    luc: Mapped[dt.datetime] = mapped_column(DateTime, default=_now, onupdate=_now)
