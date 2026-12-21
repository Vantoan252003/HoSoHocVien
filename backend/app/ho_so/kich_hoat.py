"""Hạn kích hoạt tính từ ngày hết hạn khoá cũ, và nhắc lần 1 khi học viên đã có khoá mới chưa kích hoạt.

Theo bản gốc demo/ho-so-hoc-vien-thu.html ngày 12/12/2026 (tinhGiaHan/_tuKH, hanKH, tuKHchu, KIEU_KM, kieuMacDinh).
Máy chủ Trợ lý (server/viec-cskh.mjs) tính cùng luật: đổi bên nào thì đổi cả hai.
Hàm ở đây không đọc MySQL; nhận hồ sơ (Enr) đã nạp trong World.
"""
from __future__ import annotations

from types import SimpleNamespace
from typing import Iterable, Protocol

from .rules import activation_deadline, fmt, fmt_s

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


def khoa_moi_nhac2(h: _Hs, moi: _Hs | None) -> dict | None:
    """19/12 thầy duyệt (câu 13): Nhắc lần 2 khi còn khoá mới CHƯA kích hoạt (hoặc Sales đã chốt mà chưa có hồ sơ) ⇒ ba tin CSKH thật.
    Trả số liệu để giao diện điền: gói khoá mới (số tuần; Sales chốt thì chưa biết gói), mốc 6 tháng và hạn kích hoạt (mọi gói, kể cả 48 tuần).
    Giống kieuNhac2KhoaMoi (copilot/server/viec-cskh.mjs)."""
    e = h.end()
    if moi is None or moi.sd is not None or e is None:
        return None
    tu = max(moi.rd, e)
    return {"code": getattr(moi, "code", ""), "goi": getattr(moi, "goi", "") or "", "since": tu, "sinceOld": tu == e, "activateBy": activation_deadline(tu)}


def khoa_moi_tu_don(don_ngay: int | None) -> SimpleNamespace | None:
    """14/12 thầy: Sales đã chốt mà chưa có hồ sơ mới cũng là "đã có khoá mới chưa kích hoạt"; ngày đăng ký tính theo ngày Sales chốt."""
    return None if don_ngay is None else SimpleNamespace(id=0, code="", rd=don_ngay, sd=None)


def khong_dien(loai: str, da_gia_han: bool, moi: _Hs | None, don_ngay: int | None) -> str:
    """14/12 thầy: "Khâu NHẮC HẾT HẠN phải xem khoá mới hay ko -> phím tắt đẩy khác". Học viên ĐÃ GIA HẠN thì không đưa câu mời gia hạn.

    Trả dòng chữ hiện thay cho câu mẫu, hoặc "" khi vẫn soạn như thường. Cùng luật, cùng chữ với khongDien (server/viec-cskh.mjs):
      Nhắc 1, khoá mới chưa kích hoạt hoặc Sales đã chốt mà chưa có hồ sơ ⇒ bộ câu khoá mới (KIEU_KM), không qua đây.
      Nhắc 2, cùng trường hợp đó ⇒ ba tin CSKH thật (khoa_moi_nhac2, thầy duyệt 19/12), không qua đây.
      Khoá mới đã có ngày bắt đầu, hoặc chỉ có dấu hiệu trên Pancake (Nhắc 1 lẫn 2) ⇒ chưa có câu được duyệt."""
    if loai not in ("l1", "l2") or not da_gia_han:
        return ""
    if (moi is not None and moi.sd is None) or (moi is None and don_ngay is not None):
        return ""
    duoi = " Chưa có câu được duyệt cho trường hợp này, máy không điền câu mời gia hạn."
    if moi is not None and moi.sd is not None:
        return f"Khoá mới {moi.base} đã có ngày bắt đầu {fmt(moi.sd)}." + duoi
    if moi is not None:
        return f"Đã có khoá mới {moi.base}, chưa kích hoạt." + duoi
    if don_ngay is not None:
        return f"Sales đã chốt gia hạn ngày {fmt_s(don_ngay)}, chưa có hồ sơ mới." + duoi
    return "Pancake có dấu hiệu học viên đã gia hạn, chưa có hồ sơ mới." + duoi
