"""Các bảng MySQL.

Nhóm bảng:
  - Danh mục:      packages (gói 20W/12W/8W), courses (khoá học), study_paths (lộ trình cá nhân)
  - Nhân sự:       staff, auth_sessions
  - Hồ sơ:         students (một người), enrollments (mỗi lần đăng ký = một mã khoá)
  - Thay đổi ngày: reservations (bảo lưu), extra_days (ngày cộng thêm), extra_day_requests (đề nghị cộng ngày),
                   bulk_batches (cộng ngày hàng loạt)
  - Việc CSKH:     reminders (đã nhắc), video_holds (giữ/không cấp quyền video)
  - Lịch sử:       notes (ghi chú), gmail_changes, deletion_requests, released_codes, audit_log
  - Dữ liệu ngoài (chỉ đọc, nạp từ máy quét Pancake / sheet Sales):
                   pancake_links, pancake_phones, sales_phones, sales_orders, merge_pairs,
                   reminder_signals, renewal_signals, curriculum_lessons, curriculum_items, progress_events,
                   reservation_suggestions, suggestion_dismissals, data_snapshots
"""
from __future__ import annotations

import datetime as dt

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base

ROLE = Enum("gv", "cskh", "sales", "ql", name="role")
REG_TYPE = Enum("first", "renewal", name="reg_type")  # Đăng ký lần đầu / Gia hạn
EXTRA_KIND = Enum("Nghỉ lễ", "Bảo trì", "Đền bù", "Tặng thêm", name="extra_kind")


def _now() -> dt.datetime:
    return dt.datetime.now()


# ---------------------------------------------------------------- Danh mục
class Package(Base):
    __tablename__ = "packages"
    code: Mapped[str] = mapped_column(String(4), primary_key=True)  # 20W
    days: Mapped[int] = mapped_column(SmallInteger)  # số ngày gói
    bonus_days: Mapped[int] = mapped_column(SmallInteger)  # ưu đãi cố định
    allow_reservation: Mapped[bool] = mapped_column(Boolean)  # được bảo lưu
    weeks_label: Mapped[int] = mapped_column(SmallInteger)  # "khoá 24 tuần" trong tin nhắn
    sort: Mapped[int] = mapped_column(SmallInteger, default=0)


class Course(Base):
    __tablename__ = "courses"
    name: Mapped[str] = mapped_column(String(40), primary_key=True)
    sort: Mapped[int] = mapped_column(SmallInteger, default=0)
    curriculum: Mapped[str | None] = mapped_column(String(40))  # tên giáo trình (NLCB tái bản lần 7)


class StudyPath(Base):
    __tablename__ = "study_paths"
    code: Mapped[str] = mapped_column(String(20), primary_key=True)
    sort: Mapped[int] = mapped_column(SmallInteger, default=0)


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


# ---------------------------------------------------------------- Hồ sơ
class Student(Base):
    """Một học viên (một người). Gộp các lần đăng ký cùng Gmail, hoặc đã xác minh qua ghi chú Pancake."""

    __tablename__ = "students"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    salutation: Mapped[str | None] = mapped_column(String(8))  # xưng hô: anh/chị/em/con/bạn
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)

    enrollments: Mapped[list[Enrollment]] = relationship(back_populates="student")


class Enrollment(Base):
    """Một lần đăng ký = một mã khoá học (A01234)."""

    __tablename__ = "enrollments"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(20), unique=True)  # mã hiển thị; mã dùng lại ở 2 gói: "A02345 (12W)"
    base_code: Mapped[str] = mapped_column(String(6), index=True)  # A02345
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id"), index=True)
    fb_name: Mapped[str] = mapped_column(String(120))
    full_name: Mapped[str] = mapped_column(String(120), default="")
    gmail: Mapped[str] = mapped_column(String(160), default="", index=True)
    phone: Mapped[str] = mapped_column(String(20), default="")
    package_code: Mapped[str] = mapped_column(ForeignKey("packages.code"))
    course_name: Mapped[str | None] = mapped_column(ForeignKey("courses.name"))
    study_path: Mapped[str] = mapped_column(String(20), default="")
    reg_type: Mapped[str] = mapped_column(REG_TYPE)
    registered_on: Mapped[dt.date | None] = mapped_column(Date, index=True)  # ngày đăng ký (đóng đủ học phí)
    start_on: Mapped[dt.date | None] = mapped_column(Date, index=True)  # ngày bắt đầu học; trống = chưa kích hoạt
    bonus_days: Mapped[int | None] = mapped_column(SmallInteger)  # ưu đãi riêng của mã này; trống = theo gói
    previous_enrollment_id: Mapped[int | None] = mapped_column(ForeignKey("enrollments.id", ondelete="SET NULL"))
    # Dữ liệu cũ của sheet, chỉ để đối chiếu
    sheet_note: Mapped[str] = mapped_column(String(500), default="")
    sheet_reservation_note: Mapped[str] = mapped_column(String(500), default="")
    sheet_name_note: Mapped[str] = mapped_column(String(500), default="")
    sheet_renewal: Mapped[str | None] = mapped_column(String(20))
    sheet_status: Mapped[str | None] = mapped_column(String(20))
    sheet_row: Mapped[int | None] = mapped_column(Integer)
    legacy_book: Mapped[str] = mapped_column(String(10), default="")  # sổ lưu trữ cũ (vd 2024)
    created_via: Mapped[str] = mapped_column(Enum("sheet", "web", name="created_via"), default="web")
    created_by: Mapped[str | None] = mapped_column(String(80))
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now, onupdate=_now)

    student: Mapped[Student] = relationship(back_populates="enrollments")
    package: Mapped[Package] = relationship()
    reservations: Mapped[list[Reservation]] = relationship(
        back_populates="enrollment", cascade="all, delete-orphan", order_by="Reservation.start_on"
    )
    extra_days: Mapped[list[ExtraDay]] = relationship(back_populates="enrollment", cascade="all, delete-orphan")


class Reservation(Base):
    """Một đợt bảo lưu. Tổng quá 90 ngày thì chờ quản lý duyệt (status=pending), chưa tính vào ngày kết thúc."""

    __tablename__ = "reservations"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    enrollment_id: Mapped[int] = mapped_column(ForeignKey("enrollments.id", ondelete="CASCADE"), index=True)
    start_on: Mapped[dt.date] = mapped_column(Date)
    end_on: Mapped[dt.date] = mapped_column(Date)  # ngày học lại (số ngày = end - start)
    status: Mapped[str] = mapped_column(Enum("approved", "pending", name="res_status"), default="approved")
    reason: Mapped[str] = mapped_column(String(500), default="")
    requested_by: Mapped[str | None] = mapped_column(String(80))
    requested_on: Mapped[dt.date | None] = mapped_column(Date)
    locked_on: Mapped[dt.date | None] = mapped_column(Date)  # ngày chốt
    approved_by: Mapped[str | None] = mapped_column(String(80))
    approved_on: Mapped[dt.date | None] = mapped_column(Date)
    edited: Mapped[bool] = mapped_column(Boolean, default=False)
    source: Mapped[str] = mapped_column(Enum("sheet", "web", name="res_source"), default="web")

    enrollment: Mapped[Enrollment] = relationship(back_populates="reservations")


class BulkBatch(Base):
    __tablename__ = "bulk_batches"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    kind: Mapped[str] = mapped_column(EXTRA_KIND)
    days: Mapped[int] = mapped_column(SmallInteger)
    reason: Mapped[str] = mapped_column(String(300))
    created_by: Mapped[str] = mapped_column(String(80))
    created_on: Mapped[dt.date] = mapped_column(Date)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)
    undone_at: Mapped[dt.datetime | None] = mapped_column(DateTime)
    count: Mapped[int] = mapped_column(Integer, default=0)


class ExtraDay(Base):
    """Ngày cộng thêm đã áp dụng (nghỉ lễ, bảo trì, đền bù, tặng thêm)."""

    __tablename__ = "extra_days"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    enrollment_id: Mapped[int] = mapped_column(ForeignKey("enrollments.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(EXTRA_KIND)
    days: Mapped[int] = mapped_column(SmallInteger)
    reason: Mapped[str] = mapped_column(String(300), default="")
    added_on: Mapped[dt.date | None] = mapped_column(Date)
    added_by: Mapped[str | None] = mapped_column(String(80))
    approved_by: Mapped[str | None] = mapped_column(String(80))
    batch_id: Mapped[int | None] = mapped_column(ForeignKey("bulk_batches.id", ondelete="CASCADE"), index=True)
    source: Mapped[str] = mapped_column(Enum("sheet", "web", name="extra_source"), default="web")

    enrollment: Mapped[Enrollment] = relationship(back_populates="extra_days")


class ExtraDayRequest(Base):
    """GV/CSKH/Sales không tự cộng ngày: gửi đề nghị, quản lý duyệt mới tính."""

    __tablename__ = "extra_day_requests"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    enrollment_id: Mapped[int] = mapped_column(ForeignKey("enrollments.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(EXTRA_KIND)
    days: Mapped[int] = mapped_column(SmallInteger)
    reason: Mapped[str] = mapped_column(String(300))
    requested_by: Mapped[str] = mapped_column(String(80))
    requested_by_id: Mapped[str | None] = mapped_column(String(8))
    requested_on: Mapped[dt.date] = mapped_column(Date)
    edited_on: Mapped[dt.date | None] = mapped_column(Date)
    status: Mapped[str] = mapped_column(
        Enum("pending", "approved", "rejected", "withdrawn", name="req_status"), default="pending", index=True
    )
    reject_reason: Mapped[str] = mapped_column(String(300), default="")
    handled_by: Mapped[str | None] = mapped_column(String(80))
    handled_on: Mapped[dt.date | None] = mapped_column(Date)


class DeletionRequest(Base):
    __tablename__ = "deletion_requests"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    enrollment_id: Mapped[int | None] = mapped_column(ForeignKey("enrollments.id", ondelete="SET NULL"), index=True)
    code: Mapped[str] = mapped_column(String(20))
    reason: Mapped[str] = mapped_column(String(300))
    requested_by: Mapped[str] = mapped_column(String(80))
    requested_on: Mapped[dt.date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(Enum("pending", "approved", "rejected", name="del_status"), default="pending")
    handled_by: Mapped[str | None] = mapped_column(String(80))
    handled_on: Mapped[dt.date | None] = mapped_column(Date)


class ReleasedCode(Base):
    """Mã khoá của hồ sơ đã xoá (quản lý duyệt) — cấp lại cho hồ sơ mới, mã nhỏ nhất trước."""

    __tablename__ = "released_codes"
    code: Mapped[str] = mapped_column(String(6), primary_key=True)
    released_on: Mapped[dt.date] = mapped_column(Date)


class Note(Base):
    """Ghi chú gắn vào một mã khoá; có tên người ghi, không xoá được."""

    __tablename__ = "notes"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    enrollment_id: Mapped[int] = mapped_column(ForeignKey("enrollments.id", ondelete="CASCADE"), index=True)
    body: Mapped[str] = mapped_column(Text)
    author: Mapped[str] = mapped_column(String(80))
    day: Mapped[dt.date] = mapped_column(Date)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)


class GmailChange(Base):
    __tablename__ = "gmail_changes"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    enrollment_id: Mapped[int] = mapped_column(ForeignKey("enrollments.id", ondelete="CASCADE"), index=True)
    old_gmail: Mapped[str] = mapped_column(String(160))
    new_gmail: Mapped[str] = mapped_column(String(160))
    reason: Mapped[str] = mapped_column(String(300))
    changed_by: Mapped[str] = mapped_column(String(80))
    day: Mapped[dt.date] = mapped_column(Date)


class Reminder(Base):
    """CSKH đã nhắc (hoặc sheet cũ đã ghi ngày nhắc). task_key: hoc · l1@YYYY-MM-DD · l2@YYYY-MM-DD · kh@YYYY-MM-DD · bl:<id>."""

    __tablename__ = "reminders"
    __table_args__ = (UniqueConstraint("enrollment_id", "task_key", name="uq_reminder"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    enrollment_id: Mapped[int] = mapped_column(ForeignKey("enrollments.id", ondelete="CASCADE"), index=True)
    task_key: Mapped[str] = mapped_column(String(40))
    done_on: Mapped[dt.date] = mapped_column(Date)
    source: Mapped[str] = mapped_column(Enum("sheet", "manual", name="rem_source"), default="manual")
    marked_by: Mapped[str | None] = mapped_column(String(80))
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)


class VideoHold(Base):
    """CSKH bấm "Giữ lại" (không gỡ) hoặc "Không cấp" quyền xem video cho một việc của ngày."""

    __tablename__ = "video_holds"
    task_key: Mapped[str] = mapped_column(String(60), primary_key=True)  # het@A01234@2026-11-30
    marked_by: Mapped[str] = mapped_column(String(80))
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)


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


# ---------------------------------------------------------------- Dữ liệu ngoài (chỉ đọc)
class PancakeLink(Base):
    """Hội thoại Pancake nối với mã khoá (máy quét đọc ghi chú Pancake)."""

    __tablename__ = "pancake_links"
    enrollment_code: Mapped[str] = mapped_column(String(20), primary_key=True)
    customer_name: Mapped[str] = mapped_column(String(160), default="")
    reservation_tag: Mapped[bool] = mapped_column(Boolean, default=False)  # còn tag bảo lưu
    page: Mapped[str] = mapped_column(String(8), default="LON")  # LON = page lớn, NHO = page nhỏ
    conversation_id: Mapped[str] = mapped_column(String(80), default="", index=True)


class PancakePhone(Base):
    __tablename__ = "pancake_phones"
    enrollment_code: Mapped[str] = mapped_column(String(20), primary_key=True)
    phone: Mapped[str] = mapped_column(String(20), primary_key=True)


class SalesPhone(Base):
    __tablename__ = "sales_phones"
    gmail: Mapped[str] = mapped_column(String(160), primary_key=True)
    phone: Mapped[str] = mapped_column(String(20), primary_key=True)


class SalesOrder(Base):
    """Đơn ONLINE trong sheet Sales (chỉ đọc) — dùng ngầm cho tính gia hạn."""

    __tablename__ = "sales_orders"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    sheet_ref: Mapped[str] = mapped_column(String(60), unique=True)
    closed_on: Mapped[dt.date] = mapped_column(Date, index=True)
    seller: Mapped[str] = mapped_column(String(60), default="")
    status: Mapped[str] = mapped_column(String(40), default="")
    customer_name: Mapped[str] = mapped_column(String(160), default="")
    customer_type: Mapped[str] = mapped_column(String(40), default="")
    phone: Mapped[str] = mapped_column(String(40), default="")
    gmail: Mapped[str] = mapped_column(String(160), default="")
    package_label: Mapped[str] = mapped_column(String(40), default="")


class MergePair(Base):
    """Cặp mã khác Gmail nhưng cùng một học viên (xác minh bằng ghi chú Pancake)."""

    __tablename__ = "merge_pairs"
    code_a: Mapped[str] = mapped_column(String(6), primary_key=True)
    code_b: Mapped[str] = mapped_column(String(6), primary_key=True)


class ReminderSignal(Base):
    """Đèn: máy đọc Pancake xem đã có tin nhắc cho việc nào (bl / l1 / l2 / hoc)."""

    __tablename__ = "reminder_signals"
    __table_args__ = (Index("ix_sig", "base_code", "kind", "day"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    base_code: Mapped[str] = mapped_column(String(6))
    kind: Mapped[str] = mapped_column(String(4))
    day: Mapped[dt.date] = mapped_column(Date)
    staff_message: Mapped[bool] = mapped_column(Boolean)  # có tin nhân viên
    matched: Mapped[bool] = mapped_column(Boolean)  # khớp câu nhắc
    matched_on: Mapped[dt.date | None] = mapped_column(Date)
    bulk: Mapped[bool] = mapped_column(Boolean)  # chỉ là tin gửi hàng loạt


class RenewalSignal(Base):
    """Dấu hiệu gia hạn đọc trên Pancake: gh = nói chuyện gia hạn, ck = chuyển khoản, xn = GV xác nhận, tc = từ chối."""

    __tablename__ = "renewal_signals"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    base_code: Mapped[str] = mapped_column(String(6), index=True)
    day: Mapped[dt.date] = mapped_column(Date)
    kind: Mapped[str] = mapped_column(String(4))


class CurriculumLesson(Base):
    __tablename__ = "curriculum_lessons"
    no: Mapped[str] = mapped_column(String(8), primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    chapter: Mapped[int | None] = mapped_column(SmallInteger)
    grade: Mapped[int | None] = mapped_column(SmallInteger)


class CurriculumItem(Base):
    __tablename__ = "curriculum_items"
    code: Mapped[str] = mapped_column(String(40), primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    location: Mapped[str] = mapped_column(String(200), default="")
    lesson_no: Mapped[int | None] = mapped_column(SmallInteger)


class ProgressEvent(Base):
    """Bài GV nhắc lần đầu trong tin Pancake (ref: b:<số bài> / m:<mục> / n:<mục,mục> = chưa rõ trang)."""

    __tablename__ = "progress_events"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    enrollment_code: Mapped[str] = mapped_column(String(20), index=True)
    first_on: Mapped[dt.date] = mapped_column(Date)
    last_on: Mapped[dt.date] = mapped_column(Date)
    days: Mapped[int] = mapped_column(SmallInteger)
    ref: Mapped[str] = mapped_column(String(200))


class ReservationSuggestion(Base):
    """Đề xuất bảo lưu: học viên nhắn trên Pancake có dấu hiệu cần bảo lưu."""

    __tablename__ = "reservation_suggestions"
    conversation_id: Mapped[str] = mapped_column(String(80), primary_key=True)
    page: Mapped[str] = mapped_column(String(8), default="LON")
    codes: Mapped[list] = mapped_column(JSON)  # ["A03456"]
    messages: Mapped[list] = mapped_column(JSON)  # [{d, t, nhom, loai, cau, nguon, xong}]


class SuggestionDismissal(Base):
    __tablename__ = "suggestion_dismissals"
    conversation_id: Mapped[str] = mapped_column(String(80), primary_key=True)
    dismissed_by: Mapped[str] = mapped_column(String(80))
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)


class DataSnapshot(Base):
    """Thông tin về lần nạp dữ liệu (ngày xuất sheet, lần quét Pancake…)."""

    __tablename__ = "data_snapshots"
    key: Mapped[str] = mapped_column(String(20), primary_key=True)
    value: Mapped[dict] = mapped_column(JSON)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now, onupdate=_now, server_default=func.now())
