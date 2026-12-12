"""Hạn kích hoạt tính từ ngày hết hạn khoá cũ, và nhắc lần 1 khi học viên đã có khoá mới chưa kích hoạt.

Theo bản gốc demo/ho-so-hoc-vien-thu.html ngày 12/12/2026 (tinhGiaHan/_tuKH, hanKH, tuKHchu, KIEU_KM, kieuMacDinh).
Máy chủ Trợ lý (server/viec-cskh.mjs) tính cùng luật: đổi bên nào thì đổi cả hai.
Hàm ở đây không đọc MySQL; nhận hồ sơ (Enr) đã nạp trong World.
"""
from __future__ import annotations

from typing import Iterable, Protocol

from .rules import activation_deadline, fmt_s

# 11/12 thầy: có trả bài trong 1–2 tháng gần nhất ⇒ kiểu A (mời kích hoạt khoá mới), không ⇒ kiểu B
TRA_BAI_GAN = 60


class _Hs(Protocol):
    id: int
    rd: int
    sd: int | None

    def end(self) -> int | None: ...


def tu_kich_hoat(h: _Hs, cung: Iterable[_Hs]) -> int | None:
    """12/12 thầy chốt: khoá chưa kích hoạt đăng ký khi khoá cũ (cùng người) chưa hết ⇒ 6 tháng tính từ ngày hết hạn khoá cũ.
    Trả ngày hết hạn khoá cũ (muộn nhất), hoặc None nếu tính từ ngày đăng ký như cũ."""
    if h.sd is not None or h.rd is None:
        return None
    e = -1
    for x in cung:
        if x.id == h.id:
            continue
        xe = x.end()
        if xe is not None and x.rd <= h.rd and xe > h.rd and xe > e:
            e = xe
    return e if e > h.rd else None


def han_kich_hoat(rd: int, tu: int | None) -> int:
    """hanKH: cùng ngày của 6 tháng sau ngày đăng ký, hoặc sau ngày hết hạn khoá cũ."""
    return activation_deadline(tu if tu is not None else rd)


def tu_chu(rd: int, tu: int | None) -> str:
    """tuKHchu: chữ "6 tháng từ …" trong việc Nhắc kích hoạt."""
    return "ngày hết hạn khoá cũ " + fmt_s(tu) if tu is not None and tu > rd else "ngày đăng ký " + fmt_s(rd)


def kieu_khoa_moi(bai_cuoi: int | None, T: int) -> str:
    """Kiểu mặc định của nhắc lần 1 khi đã có khoá mới chưa kích hoạt: A = có trả bài 60 ngày gần nhất, B = không."""
    return "A" if bai_cuoi is not None and bai_cuoi >= T - TRA_BAI_GAN else "B"


def khoa_moi_info(h: _Hs, moi: _Hs | None, bai_cuoi: int | None, T: int) -> dict | None:
    """coKhoaMoi: học viên đã có khoá mới (hồ sơ gia hạn) mà khoá đó chưa kích hoạt. Trả số liệu để soạn đoạn thay (doan)."""
    e = h.end()
    if moi is None or moi.sd is not None or e is None:
        return None
    return {
        "code": getattr(moi, "code", ""),
        "activateFrom": e + 1,  # "Thầy kích hoạt khoá mới cho … từ ngày …" (ngày hết hạn cũ + 1)
        "activateBy": activation_deadline(max(moi.rd, e)),  # hạn kích hoạt khoá mới
        "lastWork": bai_cuoi,
        "kieu": kieu_khoa_moi(bai_cuoi, T),
    }
