"""Luật Đăng ký ca, chép từ demo/dang-ky-ca-mo-phong.html (bản gốc, thầy chốt 27/11).

Một tuần = 7 ngày (Thứ Hai → Chủ nhật) × 19 khung giờ, nhóm thành 5 ca. Mỗi ô có mã k = ngày*100 + thứ tự khung giờ
(giống key(d,si) của bản gốc), để giao diện và máy chủ nói cùng một thứ tiếng.
"""
from __future__ import annotations

import datetime as dt
import random

# Ca: tên, giờ, các khung giờ (giờ bắt đầu), số người cần, có phải Ca Chiều (x1.5) không
CA = [
    {"ten": "Sáng", "gio": "8–12h", "slots": [8, 9, 10, 11], "can": 2, "chieu": False},
    {"ten": "Trưa", "gio": "12–16h", "slots": [12, 13, 14, 15], "can": 2, "chieu": False},
    {"ten": "Chiều", "gio": "16–20h", "slots": [16, 17, 18, 19], "can": 3, "chieu": True},
    {"ten": "Tối", "gio": "20–24h", "slots": [20, 21, 22, 23], "can": 3, "chieu": False},
    {"ten": "Khuya", "gio": "0–3h rạng sáng", "slots": [0, 1, 2], "can": 2, "chieu": False},
]
SLOTS = [{"h": h, "ci": ci} for ci, c in enumerate(CA) for h in c["slots"]]
THU = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
MOC_VUOT = 30  # sau 30 giờ trong tuần: cộng 0.5 vào hệ số (không hồi tố)
HAN_GIO = 20  # hạn gửi lịch tuần sau: 20:00 Chủ nhật (thầy chốt 27/11)

# Thẩm quyền tác vụ (quản lý bật/tắt tay). Mặc định: bật hết, trừ Check trình độ (quản lý bật cho người được check).
TAC = [("sb", "Sửa bài"), ("check", "Check trình độ"), ("ts", "Tâm sự"), ("gd", "Giải đáp / Xử lý vấn đề"),
       ("bl", "Xử lý bảo lưu"), ("gtl", "Gửi tài liệu"), ("vp", "Việc phụ")]
TAC_TEN = dict(TAC)
HS_CHON = ("tu", "1", "1.5", "2")


def key(d: int, si: int) -> int:
    return d * 100 + si


def ngay_cua(k: int) -> int:
    return k // 100


def slot_cua(k: int) -> int:
    return k % 100


def hop_le(k: int) -> bool:
    return 0 <= ngay_cua(k) < 7 and 0 <= slot_cua(k) < len(SLOTS)


def lbl(h: int) -> str:
    return f"{h:02d}–{(h + 1) % 24:02d}"


def gio_fmt(a: int, b: int) -> str:
    """Một dải giờ liền nhau, viết như tên ca: "16–22h", "20–24h", "0–3h" (Uỷ ban 15/12: một kiểu cho mọi dải giờ)."""
    return f"{a % 24}–{(b + 1) % 24 or 24}h"


def khoang_gio(hs: list[int]) -> str:
    """Giờ bắt đầu theo thứ tự trong ngày → "16–22h, 0–2h" (khoangGio bản gốc)."""
    tt = list(hs)
    out, a, b = [], None, None
    for h in tt:
        if a is not None and h == (b + 1) % 24:
            b = h
            continue
        if a is not None:
            out.append(gio_fmt(a, b))
        a = b = h
    if a is not None:
        out.append(gio_fmt(a, b))
    return ", ".join(out)


def thu_hai(d: dt.date) -> dt.date:
    return d - dt.timedelta(days=d.weekday())


def tuan_dang_ky(hom_nay: dt.date) -> dt.date:
    """Tuần đang nhận đăng ký: tuần bắt đầu từ Thứ Hai sau hôm nay (hạn 20:00 Chủ nhật trước đó)."""
    return thu_hai(hom_nay) + dt.timedelta(days=7)


def gio_bat_dau(tuan: dt.date, k: int) -> dt.datetime:
    """Lúc bắt đầu thật của ô k trong tuần: Ca Khuya (0–3h) thuộc ngày vận hành hôm trước, nên rơi vào ngày lịch sau."""
    h = SLOTS[slot_cua(k)]["h"]
    return dt.datetime.combine(tuan + dt.timedelta(days=ngay_cua(k) + (1 if h < 3 else 0)), dt.time(h))


def da_qua(tuan: dt.date, k: int, luc: dt.datetime) -> bool:
    """Thầy 19/12: GV KHÔNG được xin đổi giờ đã là quá khứ (Quản lý được sửa).
    "Đã qua" = ô đã bắt đầu, kể cả ô đang chạy dở (thầy chốt Q8: "đúng"; VD 9:20 không xin bỏ 9–10h được, dùng Xin nghỉ sớm)."""
    return gio_bat_dau(tuan, k) <= luc


def dang_chay(tuan: dt.date, k: int, luc: dt.datetime) -> bool:
    """Ô đang chạy dở: đã bắt đầu, chưa hết giờ. Chỉ ô này mới Xin nghỉ sớm được (đề xuất BÍ THƯ cho Q8)."""
    return gio_bat_dau(tuan, k) <= luc < gio_bat_dau(tuan, k) + dt.timedelta(hours=1)


# Mặc định của luật Quản lý sửa được (BÍ THƯ 20/12): số đang áp đọc ở luat_sua.doc(db), không đọc thẳng các hằng này.
# Thầy 19/12: "Mỗi tuần đc request AUTO phê duyệt trong web - dời/đổi ca max 3 lần ... chỉ dc max 3 lần nữa, là nút request ko còn hiện."
# Q1 tuần T2→CN · Q2 "một lần bấm gửi chỉ đc thay đổi tối đa 8 chi tiết" (một chi tiết = một ô giờ thêm hoặc bỏ).
LUOT_TU_DUYET = 3
LUOT_TOI_DA = 6
DOI_MOI_LAN = 8
HET_LUOT = "Đã hết lượt đổi giờ của tuần này. Cần đổi thêm thì nhắn Quản lý duyệt thủ công."  # Q9, BÍ THƯ chốt chữ


def han_gui(tuan: dt.date, gio: int = HAN_GIO) -> dt.datetime:
    """gio: giờ hạn đang áp (Quản lý sửa được từ 20/12, luat_sua.doc); HAN_GIO chỉ là mặc định."""
    return dt.datetime.combine(tuan - dt.timedelta(days=1), dt.time(gio, 0))


def han_txt(tuan: dt.date, gio: int = HAN_GIO) -> str:
    cn = tuan - dt.timedelta(days=1)
    return f"{gio}:00 Chủ Nhật {cn.day:02d}/{cn.month:02d}"


def ten_tuan(tuan: dt.date) -> str:
    cuoi = tuan + dt.timedelta(days=6)
    return f"{tuan.day:02d}/{tuan.month:02d} – {cuoi.day:02d}/{cuoi.month:02d}"


def ngay_txt(tuan: dt.date, d: int) -> str:
    x = tuan + dt.timedelta(days=d)
    return f"{x.day:02d}/{x.month:02d}"


def ca_txt(tuan: dt.date, ks: list[int]) -> str:
    """Các ô của MỘT ngày → "T5 03/12 · 20–22h"."""
    d = ngay_cua(ks[0])
    return f"{THU[d]} {ngay_txt(tuan, d)} · {khoang_gio([SLOTS[slot_cua(k)]['h'] for k in ks])}"


def hs_txt(v: str) -> str:
    return "hệ số tự tính" if v == "tu" else f"x{float(v):.1f}"


# ---------------------------------------------------------------- phân công check trình độ
def phan_check(tuan: dt.date, lich: dict[str, set[int]], quyen_check: set[str], cu: dict[int, dict]) -> dict[int, dict]:
    """Theo mã Apps Script của thầy Minh (bản 16/11), thêm bước lọc quyền (capNhatCheck bản gốc):
    trọng số = giờ đăng ký cả tuần / (số lượt đã được phân + 1); không ghi đè lượt cũ còn hợp lệ;
    giờ không ai trực thì mượn người giờ sau, không vượt giờ nghỉ trưa (12h).
    lich: tên GV → các ô đang trực (bỏ người chưa có lịch). cu: các lượt đã phân trước {k: {n, muon}}."""
    def duoc(d: int, si: int) -> list[str]:
        return [n for n, s in lich.items() if n in quyen_check and key(d, si) in s]

    def nguon_muon(d: int, si: int) -> list[str]:
        for s in range(si + 1, len(SLOTS)):
            if SLOTS[s]["h"] == 12:
                break
            p = duoc(d, s)
            if p:
                return p
        return []

    out: dict[int, dict] = {}
    for k, v in cu.items():  # giữ lượt cũ còn hợp lệ
        d, si = ngay_cua(k), slot_cua(k)
        p = duoc(d, si)
        ok = v["n"] in quyen_check and (
            (p == [] and v["n"] in nguon_muon(d, si)) if v.get("muon") else v["n"] in p)
        if ok:
            out[k] = v
    gio_tuan = {n: len(s) for n, s in lich.items()}
    da_chon: dict[str, int] = {}
    for v in out.values():
        da_chon[v["n"]] = da_chon.get(v["n"], 0) + 1
    r = random.Random(f"check-{tuan.isoformat()}")
    for d in range(7):
        for si in range(len(SLOTS)):
            k = key(d, si)
            if k in out:
                continue
            pool, muon = duoc(d, si), False
            if not pool:
                pool = nguon_muon(d, si)
                muon = bool(pool)
            if not pool:
                continue
            w = [gio_tuan[n] / (da_chon.get(n, 0) + 1) for n in pool]
            t = sum(w)
            if t <= 0:
                continue
            x, chon = r.random() * t, pool[-1]
            for n, wi in zip(pool, w):
                x -= wi
                if x < 0:
                    chon = n
                    break
            out[k] = {"n": chon, "muon": muon}
            da_chon[chon] = da_chon.get(chon, 0) + 1
    return out
