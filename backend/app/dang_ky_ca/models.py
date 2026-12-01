"""Các bảng của Đăng ký ca. Nhân sự, đăng nhập, nhật ký dùng bảng chung (app/core/models.py).

  - ca_weeks:     một tuần (Thứ Hai), đã chốt chưa, ai chốt
  - ca_regs:      lịch của một GV trong một tuần: giờ đang chọn, lần gửi gần nhất, hệ số riêng, giờ tăng ca, yêu cầu đổi giờ
  - ca_changes:   yêu cầu đổi giờ quản lý đã xử lý (mục "Đã xử lý")
  - ca_quyen:     thẩm quyền tác vụ của từng GV (quản lý bật/tắt)
  - ca_checks:    giờ nào ai phụ trách check trình độ
"""
from __future__ import annotations

import datetime as dt

from sqlalchemy import JSON, Boolean, Date, DateTime, ForeignKey, Integer, SmallInteger, String
from sqlalchemy.orm import Mapped, mapped_column

from ..core.db import Base
from ..core.models import _now


class CaWeek(Base):
    __tablename__ = "ca_weeks"
    start: Mapped[dt.date] = mapped_column(Date, primary_key=True)  # Thứ Hai
    locked_at: Mapped[dt.datetime | None] = mapped_column(DateTime)
    locked_by: Mapped[str | None] = mapped_column(String(80))


class CaReg(Base):
    __tablename__ = "ca_regs"
    week: Mapped[dt.date] = mapped_column(Date, primary_key=True)
    staff_id: Mapped[str] = mapped_column(ForeignKey("staff.id", ondelete="CASCADE"), primary_key=True)
    sel: Mapped[list] = mapped_column(JSON, default=list)  # các ô đang chọn (k = ngày*100 + khung giờ)
    status: Mapped[str] = mapped_column(String(8), default="nhap")  # nhap = nháp, gui = đã gửi
    sel_gui: Mapped[list | None] = mapped_column(JSON)  # lịch của lần gửi gần nhất
    gui_at: Mapped[dt.datetime | None] = mapped_column(DateTime)
    rieng: Mapped[dict] = mapped_column(JSON, default=dict)  # {k: hệ số} quản lý đặt (đổi giờ / tăng ca)
    tang: Mapped[list] = mapped_column(JSON, default=list)  # các ô quản lý thêm tăng ca
    yc: Mapped[dict | None] = mapped_column(JSON)  # yêu cầu đổi giờ đang chờ {them, bo, ly, at}
    yc_kq: Mapped[dict | None] = mapped_column(JSON)  # kết quả lần xin gần nhất {tt: ok/no, ai, f}
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now, onupdate=_now)


class CaChange(Base):
    __tablename__ = "ca_changes"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    week: Mapped[dt.date] = mapped_column(Date, index=True)
    staff_id: Mapped[str] = mapped_column(String(8))
    txt: Mapped[str] = mapped_column(String(200))
    at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)


class CaQuyen(Base):
    __tablename__ = "ca_quyen"
    staff_id: Mapped[str] = mapped_column(ForeignKey("staff.id", ondelete="CASCADE"), primary_key=True)
    task: Mapped[str] = mapped_column(String(10), primary_key=True)
    on: Mapped[bool] = mapped_column(Boolean)


class CaCheck(Base):
    __tablename__ = "ca_checks"
    week: Mapped[dt.date] = mapped_column(Date, primary_key=True)
    k: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    staff_id: Mapped[str] = mapped_column(String(8))
    muon: Mapped[bool] = mapped_column(Boolean, default=False)  # mượn người của giờ sau
