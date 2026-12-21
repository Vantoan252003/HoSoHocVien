"""Các bảng của Đăng ký ca. Nhân sự, đăng nhập, nhật ký dùng bảng chung (app/core/models.py).

  - ca_weeks:     một tuần (Thứ Hai), đã chốt chưa, ai chốt
  - ca_regs:      lịch của một GV trong một tuần: giờ đang chọn, lần gửi gần nhất, hệ số riêng, giờ tăng ca, yêu cầu đổi giờ
  - ca_changes:   yêu cầu đổi giờ quản lý đã xử lý (mục "Đã xử lý")
  - ca_luot:      mỗi lần GV gửi xin đổi giờ sau khi chốt = một lượt (3 tự duyệt + 3 chờ Quản lý mỗi tuần, thầy 19/12)
  - ca_nghi_som:  GV đang trong ca xin nghỉ sớm, Quản lý duyệt (đề xuất BÍ THƯ cho Q8)
  - ca_quyen:     thẩm quyền tác vụ của từng GV (quản lý bật/tắt)
  - ca_checks:    giờ nào ai phụ trách check trình độ
  - ca_vi_pham:   vi phạm nội quy quản lý ghi (không xoá, chỉ "gỡ" kèm người gỡ)
  - ca_cap_bac:   cấp bậc từng GV kèm tháng bắt đầu tính (mỗi lần đổi là một dòng)
  - ca_cap_bac_quy: lần quản lý chốt xếp cấp bậc của từng quý
  - ca_ghi_chu:   ghi chú trên Lịch cả đội (theo ngày, hoặc theo giờ của một GV); xoá = ẩn với GV, vẫn lưu vết
  - ca_nguon:     số nhập từ sheet Đăng ký ca (giờ, WU từng ca) và sổ cái WU, để tab Kết quả tính lương
"""
from __future__ import annotations

import datetime as dt

from sqlalchemy import JSON, Boolean, Date, DateTime, ForeignKey, Integer, SmallInteger, String, Text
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


class CaLuot(Base):
    """Thầy 19/12: mỗi lần GV bấm Gửi xin đổi giờ (lịch đã chốt) = một lượt. 3 lượt đầu tuần web tự duyệt, 3 lượt sau chờ
    Quản lý, hết 6 thì thôi. loai: tu-duyet / cho / ql-duyet / tu-choi (đều tính lượt) · rut / hoan-tac (không tính, Q5, Q10).
    Không tính: vào ca sớm từ Trợ lý, tăng ca và sửa lịch của Quản lý, xin nghỉ sớm (Q3, Q13)."""

    __tablename__ = "ca_luot"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    week: Mapped[dt.date] = mapped_column(Date, index=True)
    staff_id: Mapped[str] = mapped_column(String(8), index=True)
    loai: Mapped[str] = mapped_column(String(10))
    them: Mapped[list] = mapped_column(JSON, default=list)
    bo: Mapped[list] = mapped_column(JSON, default=list)
    ly: Mapped[str] = mapped_column(String(300), default="")
    truoc: Mapped[dict | None] = mapped_column(JSON)  # tự duyệt: lịch ngay trước lúc đổi {sel, rieng, tang}, để Hoàn tác
    thieu: Mapped[list | None] = mapped_column(JSON)  # tự duyệt: ô bỏ xong thì thiếu người (Q11 a: vẫn duyệt, Quản lý thấy cảnh báo)
    at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)


class CaNghiSom(Base):
    """Đề xuất của BÍ THƯ cho Q8 (thầy: "hoặc nên thêm module xin nghỉ sớm (kèm lý do)"): GV đang trong ca xin nghỉ sớm,
    bắt buộc lý do, Quản lý duyệt. Không tính lượt đổi giờ. Đồng ý thì bỏ các ô đó khỏi lịch."""

    __tablename__ = "ca_nghi_som"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    week: Mapped[dt.date] = mapped_column(Date, index=True)
    staff_id: Mapped[str] = mapped_column(String(8), index=True)
    ks: Mapped[list] = mapped_column(JSON)  # ô đang chạy + các ô liền sau GV chọn nghỉ luôn
    ly: Mapped[str] = mapped_column(String(300))
    tt: Mapped[str] = mapped_column(String(4), default="cho")  # cho / ok / no / rut
    ai: Mapped[str | None] = mapped_column(String(80))
    ly_ql: Mapped[str | None] = mapped_column(String(300))
    at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)
    xu_ly_at: Mapped[dt.datetime | None] = mapped_column(DateTime)


class CaTraVe(Base):
    """Q12 (BÍ THƯ duyệt 19/12, thầy: "phải chuyển người chứ ko lẽ để ngâm vậy chết luôn"; 19/12 sau: "bot sẽ khai tử"): Checklist ca GV báo về mỗi lần trả bài
    của một GV (hết ca, đổi giờ, nghỉ sớm) và lúc giao lại cho người khác. Web chỉ hiện, không giao. Một dòng = một bài của một lần trả."""

    __tablename__ = "ca_tra_ve"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    ma: Mapped[str] = mapped_column(String(80), unique=True)  # khoá bên gọi gửi (số việc + lúc giao), gửi lại thì cập nhật
    week: Mapped[dt.date] = mapped_column(Date, index=True)  # tuần của lúc trả
    staff_id: Mapped[str | None] = mapped_column(String(8), index=True)  # GV bị trả bài (None = bên gọi gửi tên lạ)
    ten_gv: Mapped[str] = mapped_column(String(60))  # tên bên gọi gửi
    hv: Mapped[str] = mapped_column(String(120), default="")
    cid: Mapped[str] = mapped_column(String(80), default="")
    page: Mapped[str] = mapped_column(String(10), default="")
    ly_do: Mapped[str] = mapped_column(String(200), default="")
    giao_luc: Mapped[dt.datetime | None] = mapped_column(DateTime)
    tra_luc: Mapped[dt.datetime] = mapped_column(DateTime)
    giao_lai: Mapped[str | None] = mapped_column(String(60))  # tên GV nhận lại (báo sau)
    giao_lai_luc: Mapped[dt.datetime | None] = mapped_column(DateTime)
    at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now, onupdate=_now)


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


class CaViPham(Base):
    __tablename__ = "ca_vi_pham"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    staff_id: Mapped[str] = mapped_column(ForeignKey("staff.id", ondelete="CASCADE"), index=True)
    ma: Mapped[str] = mapped_column(String(8))  # điều khoản Nội quy (a1, b2, c3…)
    ngay: Mapped[dt.date] = mapped_column(Date)  # ngày vi phạm
    ghi: Mapped[str] = mapped_column(String(200), default="")  # bằng chứng
    ph: Mapped[str] = mapped_column(String(60), default="")  # người phát hiện (GV không thấy)
    ai: Mapped[str] = mapped_column(String(60))  # quản lý ghi
    luc: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)
    go: Mapped[str | None] = mapped_column(String(60))  # ai gỡ
    go_luc: Mapped[dt.datetime | None] = mapped_column(DateTime)


class CaCapBac(Base):
    __tablename__ = "ca_cap_bac"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    staff_id: Mapped[str] = mapped_column(ForeignKey("staff.id", ondelete="CASCADE"), index=True)
    cap: Mapped[str] = mapped_column(String(10))  # Trainee / Junior / Senior
    tu: Mapped[str] = mapped_column(String(7))  # tháng bắt đầu tính, YYYY-MM
    ai: Mapped[str] = mapped_column(String(60))
    luc: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)
    ngay: Mapped[dt.date] = mapped_column(Date)  # ngày xếp (dùng tính đúng hạn / trễ)
    ly: Mapped[str] = mapped_column(String(160), default="")


class CaCapBacQuy(Base):
    __tablename__ = "ca_cap_bac_quy"
    k: Mapped[str] = mapped_column(String(7), primary_key=True)  # quý: 2027-1
    ai: Mapped[str] = mapped_column(String(60))
    luc: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)
    ngay: Mapped[dt.date] = mapped_column(Date)
    tom: Mapped[str] = mapped_column(String(200))
    ds: Mapped[dict] = mapped_column(JSON, default=dict)  # {tên: {cu, moi}}


class CaGhiChu(Base):
    __tablename__ = "ca_ghi_chu"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    ngay: Mapped[dt.date] = mapped_column(Date, index=True)
    h: Mapped[int | None] = mapped_column(SmallInteger)  # giờ (ghi chú theo giờ của một GV); trống = ghi chú của ngày
    n: Mapped[str | None] = mapped_column(String(60))  # GV của ô giờ đó
    ai: Mapped[str] = mapped_column(String(60))  # người ghi
    txt: Mapped[str] = mapped_column(Text)
    luc: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)
    xoa_ai: Mapped[str | None] = mapped_column(String(60))
    xoa_luc: Mapped[dt.datetime | None] = mapped_column(DateTime)


class CaNguon(Base):
    __tablename__ = "ca_nguon"
    ten: Mapped[str] = mapped_column(String(20), primary_key=True)  # ca-that (sheet Đăng ký ca) / so-cai (sổ cái WU)
    data: Mapped[dict] = mapped_column(JSON)
    nap_luc: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)
