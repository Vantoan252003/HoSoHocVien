"""Luật nghiệp vụ Hồ sơ học viên (lấy từ sheet Hồ sơ và các lần thầy chốt).

Ngày bên trong được tính bằng SỐ NGÀY kể từ 01/01/1970 (giống bản HTML cũ), để cộng trừ cho gọn.
Chỉ đổi sang ngày tháng ở chỗ đọc/ghi MySQL và trả về cho giao diện.
"""
from __future__ import annotations

import datetime as dt
import re
import unicodedata

from ..core.ngay import EPOCH, d2n, fmt, fmt_s, from_iso, iso, n2d  # noqa: F401  (dùng chung, gọi qua rules cho gọn)

# Gói: số ngày gói, ưu đãi cố định, có được bảo lưu không, "khoá N tuần" trong tin nhắn.
# 12/12: đọc từ file chung copilot/data/luat-goi.json (luat_goi.py), không viết cứng ở đây nữa.
from .luat_goi import DEFAULT_PACKAGE, PACKAGES, goi as package_rule  # noqa: E402,F401
COURSES = ["NLCB GRADE 1", "NLCB GRADE 2", "DCB GRADE 1", "DNC GRADE 2", "COVER GRADE 1", "COVER GRADE 2", "DTC GRADE 1"]
STUDY_PATHS = ["NLCB-NT0", "NLCB-1A", "NLCB-1B", "NLCB-1C", "NLCB-2A", "NLCB-2B", "NLCB-2C", "NLCB-2D", "NLCB-2E"]
EXTRA_KINDS = {
    "Nghỉ lễ": "VD: Nghỉ Tết 2027",
    "Bảo trì": "VD: Pancake lỗi 3 ngày, GV không sửa bài được",
    "Đền bù": "VD: Xử lý khủng hoảng ngày 9/10",
    "Tặng thêm": "VD: Hoàn thành challenge 2",
}

RES_MAX = 90  # tổng ngày bảo lưu tối đa; số đợt KHÔNG giới hạn
RES_MIN = 7  # 12/12 thầy chốt: mỗi đợt tối thiểu 7 ngày (đúng 7 ngày thì được). Chỉ chặn lúc tạo / sửa; đợt ngắn đã có giữ nguyên
REMIND_START_MIN_GAP = 3  # bắt đầu học từ 3 ngày sau đăng ký thì CSKH nhắc học
ACTIVATE_MONTHS = 6  # khoá chưa kích hoạt phải bắt đầu trong 6 tháng kể từ ngày đăng ký
RENEW_NO_AFTER = 14  # hết hạn quá 14 ngày không thấy gì ⇒ Không gia hạn
RENEW_RETURN_WINDOW = 30  # đăng ký lại trong 30 ngày sau hết hạn vẫn tính gia hạn
SALES_BEFORE = 14  # đơn Sales "có hồ sơ" khi hồ sơ đăng ký từ 14 ngày trước ngày chốt
VIDEO_FAR_START = 7  # hẹn học từ 7 ngày sau đăng ký ⇒ máy cấp video đúng ngày bắt đầu

REG_LABEL = {"first": "Đăng ký lần đầu", "renewal": "Gia hạn"}
REG_FROM_LABEL = {v: k for k, v in REG_LABEL.items()}

CODE_RE = re.compile(r"^[A-Z]\d{5}$")
GMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
PHONE_RE = re.compile(r"^0\d{9,10}$")
LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
WEEKDAYS = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ nhật"]


# ---------------------------------------------------------------- ngày
def make_day(y: int, m: int, d: int) -> int:
    return d2n(dt.date(y, m, d))


def month_start(n: int) -> int:
    d = n2d(n)
    return make_day(d.year, d.month, 1)


def activation_deadline(reg: int) -> int:
    """Hạn kích hoạt = cùng ngày của 6 tháng sau (tháng thiếu ngày thì lấy ngày cuối tháng)."""
    d = n2d(reg)
    m = d.month + ACTIVATE_MONTHS
    y = d.year + (m - 1) // 12
    m = (m - 1) % 12 + 1
    import calendar

    last = calendar.monthrange(y, m)[1]
    return make_day(y, m, min(d.day, last))


# ---------------------------------------------------------------- chữ
def fold(s: str | None) -> str:
    """Bỏ dấu, chữ thường — để tìm kiếm."""
    s = unicodedata.normalize("NFD", str(s or ""))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return s.replace("đ", "d").replace("Đ", "D").lower()


# Xếp tên như bản gốc (localeCompare(..., 'vi')): ă â đ ê ô ơ ư là chữ riêng (đ sau d),
# rồi mới tới dấu thanh (không dấu, huyền, hỏi, ngã, sắc, nặng), rồi chữ thường trước chữ hoa.
_VI_CHU = "aăâbcdđeêfghijklmnoôơpqrstuưvwxyz"
_VI_THANH = {"\u0300": 1, "\u0309": 2, "\u0303": 3, "\u0301": 4, "\u0323": 5}


def vi_key(s: str | None):
    ch, th, hoa = [], [], []
    for c in unicodedata.normalize("NFC", str(s or "")):
        d = unicodedata.normalize("NFD", c)
        goc = "".join(x for x in d if x not in _VI_THANH)
        thanh = next((_VI_THANH[x] for x in d if x in _VI_THANH), 0)
        g = unicodedata.normalize("NFC", goc)
        lo = g.lower()
        if lo in _VI_CHU:
            k = 3000 + _VI_CHU.index(lo)
        elif lo.isdigit():
            k = 2000 + int(lo)
        elif lo.isalpha():
            k = 4000 + ord(fold(lo)[:1] or lo)
        else:
            k = 0 if lo.isspace() else 1 + ord(lo) % 1000
        ch.append(k)
        th.append(thanh)
        hoa.append(0 if g == lo else 1)
    return (ch, th, hoa)


def norm_phone(x: str | None) -> str:
    s = re.sub(r"[\s.\-]", "", str(x or ""))
    return re.sub(r"^\+?84", "0", s)


def digits_query(q: str) -> str:
    d = norm_phone(q)
    return d if d.isdigit() else ""


def norm_gmail_loose(g: str | None) -> str:
    """Gộp các kiểu viết Gmail khác nhau (bỏ dấu chấm, +nhãn, gõ sai tên miền) — dùng để khớp đơn Sales."""
    g = re.sub(r"\s", "", str(g or "")).lower()
    if "@" not in g:
        return ""
    u, d = g.split("@", 1)
    if d == "googlemail.com" or re.match(r"^(gmai|gmal|gmial)", d):
        d = "gmail.com"
    u = u.split("+")[0]
    if d == "gmail.com":
        u = u.replace(".", "")
    return u + "@" + d


def code_num(code: str | None) -> int:
    m = re.match(r"^([A-Z])(\d{5})", code or "")
    return LETTERS.index(m.group(1)) * 100000 + int(m.group(2)) if m else -1


def num_code(n: int) -> str | None:
    if n < 0 or n >= 26 * 100000:
        return None
    return LETTERS[n // 100000] + str(n % 100000).zfill(5)
