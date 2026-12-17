"""Kiểm tra trước khi lưu (dùng cho cả "xem trước" lẫn lúc lưu thật).

Mỗi hàm trả về dict: lỗi (chặn lưu), cảnh báo (vẫn lưu được) và phần tính sẵn để giao diện hiện.
"""
from __future__ import annotations

import re
from dataclasses import dataclass

from . import kich_hoat
from .engine import Enr, World
from .rules import (
    GMAIL_RE,
    DEFAULT_PACKAGE,
    PACKAGES,
    PHONE_RE,
    REMIND_START_MIN_GAP,
    RES_MAX,
    RES_MIN,
    fmt,
    fmt_s,
    from_iso,
    month_start,
    norm_phone,
)


def _day(s: str | None) -> int | None:
    try:
        return from_iso(s) if s else None
    except ValueError:
        return None


def sid_of_gmail(w: World, gmail: str) -> int | None:
    g = (gmail or "").strip().lower()
    if not g:
        return None
    for e in w.E.values():
        if e.gmail.strip().lower() == g:
            return e.sid
    return None


def overlap(w: World, sd: int | None, goi: str, gmail: str, skip: Enr | None, prev_code: str | None) -> str | None:
    """Khoá mới không được chồng lên khoá cũ còn hạn của cùng học viên."""
    if sd is None:
        return None
    g = PACKAGES.get(goi) or PACKAGES[DEFAULT_PACKAGE]
    e = sd + g["days"] + g["bonus"]
    kg = sid_of_gmail(w, gmail)
    for x in w.E.values():
        if skip is not None and x.id == skip.id:
            continue
        if x.sd is None:
            continue
        if not (x.code == prev_code or (kg is not None and x.sid == kg)):
            continue
        if sd <= x.end() and e >= x.sd:
            return f"Khoá {x.code} của học viên này còn học tới {fmt(x.end())}. Ngày bắt đầu khoá mới phải sau ngày đó, hoặc để trống (chưa kích hoạt)."
    return None


def pancake_note_line(code: str) -> str:
    """Dòng máy ghi lên Pancake. 13/12 thầy: CHỈ còn đúng mã khoá ("A09999"), bỏ ngày, Grade, số tuần gia hạn. Ngày xem ở Hồ sơ."""
    return (code or "").strip()


def thu_tu_khoa_cu(h: Enr) -> tuple[int, int, int]:
    """Khoá nào là khoá cũ gần nhất: ngày hết hạn trong hồ sơ. Khoá chưa kích hoạt thì ước từ ngày đăng ký + số ngày của gói."""
    g = PACKAGES.get(h.goi) or PACKAGES[DEFAULT_PACKAGE]
    het = h.end() if h.sd is not None else (h.rd or 0) + g["days"] + g["bonus"]
    return (het or 0, h.rd or 0, h.id)


def plain_end(goi: str, sd: int | None) -> int | None:
    if sd is None:
        return None
    g = PACKAGES[goi]
    return sd + g["days"] + g["bonus"]


# ---------------------------------------------------------------- hồ sơ mới / gia hạn
@dataclass
class _HoSoSapTao:
    """Hồ sơ đang điền trên form, chưa có trong World: vừa đủ cho kich_hoat.tu_kich_hoat."""

    rd: int
    id: int = -1
    sd: int | None = None

    def end(self) -> int | None:
        return None


def han_kich_hoat_moi(w: World, rd: int, gmail: str, prev: Enr | None) -> tuple[int, int | None]:
    """(hạn kích hoạt, ngày hết hạn khoá cũ nếu tính từ đó) của hồ sơ sắp tạo. Cùng luật với hồ sơ đã tạo (World.activation)."""
    g = (gmail or "").strip().lower()
    cu = prev or (next((h for h in w.E.values() if h.gmail.strip().lower() == g), None) if g else None)
    tu = kich_hoat.tu_kich_hoat(_HoSoSapTao(rd), w.same_person(cu).values()) if cu else None
    return kich_hoat.han_kich_hoat(rd, tu), tu


def chan_kich_hoat(w: World, h: Enr, rd: int | None, sd: int | None, T: int) -> str | None:
    """18/12 thầy: "khoá quá 6 tháng chưa học thì chuyển sang 'Hết hạn kích hoạt', chỉ Quản lý mở lại được kèm lý do".
    Một chỗ kiểm cho cả web (sửa hồ sơ) lẫn cửa hẹp Trợ lý (/api/tro-ly/kich-hoat). Trả câu báo lỗi, hoặc None nếu được."""
    if h.sd is not None or h.mo_lai is not None or h.han_kh is None:
        return None
    if h.het_han_kh(T):
        if sd is None and rd == h.rd:
            return None  # sửa tên, SĐT… vẫn được
        tu = w.activate_from(h)
        return (f"Khoá {h.code} đã hết hạn kích hoạt ngày {fmt(h.han_kh)} (6 tháng từ {kich_hoat.tu_chu(h.rd, tu)}). "
                "Không kích hoạt, không đổi ngày đăng ký được nữa. Cần Quản lý mở lại trên web Hồ sơ.")
    if sd is None:
        return None
    han = h.han_kh
    if rd is not None and rd != h.rd:
        han = kich_hoat.han_kich_hoat(rd, kich_hoat.tu_kich_hoat(_HoSoSapTao(rd, h.id), w.same_person(h).values()))
    if sd > han:
        return f"Ngày bắt đầu {fmt(sd)} sau hạn kích hoạt {fmt(han)}. Chọn ngày bắt đầu từ {fmt(han)} trở về trước."
    return None


def check_new(w: World, f: dict, T: int) -> dict:
    err: dict[str, str] = {}
    warn: list[dict] = []
    fb = (f.get("fb") or "").strip()
    gmail = (f.get("gmail") or "").strip()
    goi = f.get("goi") or DEFAULT_PACKAGE
    reg = f.get("regType") or "first"
    rd, sd = _day(f.get("rd")), _day(f.get("sd"))
    prev = w.E.get(f.get("previousId")) if f.get("previousId") else None
    if not fb:
        err["fb"] = "Cần tên Facebook."
    if not GMAIL_RE.match(gmail):
        err["gmail"] = "Gmail chưa đúng dạng."
    if goi not in PACKAGES:
        err["goi"] = "Gói không đúng."
    if rd is None:
        err["rd"] = "Cần ngày đăng ký."
    phone = (f.get("phone") or "").strip()
    if phone and not PHONE_RE.match(norm_phone(phone)):
        err["phone"] = "Số điện thoại chưa đúng (10 số, bắt đầu bằng 0)."
    if reg == "renewal" and not prev:
        err["previousId"] = "Chọn hồ sơ cũ của học viên."
    if f.get("sd") and sd is None:
        err["sd"] = "Ngày bắt đầu chưa đúng."
    elif sd is not None and rd is not None and sd < rd:
        err["sd"] = "Ngày bắt đầu đang trước ngày đăng ký."
    elif sd is not None and goi in PACKAGES:
        x = overlap(w, sd, goi, gmail, None, prev.code if reg == "renewal" and prev else None)
        if x:
            err["sd"] = x
    if reg == "first" and "gmail" not in err:
        t = next((h for h in w.E.values() if h.gmail.lower() == gmail.lower()), None)
        if t:
            warn.append({"enrollmentId": t.id, "studentId": t.sid, "text": f"Gmail này đã có hồ sơ {t.code} ({t.goi}). Có phải học viên gia hạn?"})
    code = w.next_code(w.released)
    if not code:
        err["code"] = "Đã dùng hết mã tới Z99999."
    # xem trước
    prev_view = None
    if goi in PACKAGES:
        g = PACKAGES[goi]
        e = plain_end(goi, sd)
        hints = []
        if sd is None and rd is not None:
            hk, tu = han_kich_hoat_moi(w, rd, gmail, prev if reg == "renewal" else None)
            hints.append(f"Chưa kích hoạt: khoá phải bắt đầu học trước {fmt(hk)} (6 tháng từ {kich_hoat.tu_chu(rd, tu)}). CSKH được nhắc ngày {fmt(month_start(hk))}.")
        elif rd is not None and sd is not None and sd - rd >= REMIND_START_MIN_GAP:
            hints.append(f"CSKH sẽ nhắc học ngày {fmt_s(sd)}.")
        else:
            hints.append("Không có nhắc học: bắt đầu chưa tới 3 ngày sau đăng ký.")
        if e is not None:
            hints.append(f"Nhắc hết hạn: lần 1 ngày {fmt_s(e - 7)}, lần 2 ngày {fmt_s(e)}.")
        hints.append("Được bảo lưu tối đa 90 ngày." if g["res"] else f"Gói {goi} không có bảo lưu.")
        if sd is None:
            status = ("Chưa kích hoạt", "mute")
        elif sd > T:
            status = ("Đã hẹn ngày học", "moi")
        elif T > e:
            status = ("Đã hết hạn", "mute")
        elif T == e:
            status = ("Hết hạn hôm nay", "bad")
        elif e - T <= 10:
            status = ("Sắp hết hạn", "warn")
        else:
            status = ("Đang học", "ok")
        prev_view = {
            "status": status[0], "tone": status[1], "end": e, "endText": fmt(e),
            "formula": f"{g['days']} ngày gói" + (f" + {g['bonus']} ưu đãi" if g["bonus"] else "") if e is not None else "",
            "learnDays": e - max(T, sd) if e is not None and e >= T else None, "hints": hints,
            "pancakeNote": pancake_note_line(code),
        }
    return {"errors": err, "warnings": warn, "code": code, "preview": prev_view, "rd": rd, "sd": sd, "prev": prev}


# ---------------------------------------------------------------- sửa hồ sơ
def check_edit(w: World, h: Enr, f: dict, T: int) -> dict:
    rd, sd = _day(f.get("rd")), _day(f.get("sd"))
    gm = (f.get("gmail") if f.get("gmail") is not None else h.gmail).strip()
    phone = norm_phone(f.get("phone") or "")
    k: dict = {"changes": [], "warnings": [], "error": None}
    fb = (f.get("fb") or "").strip()
    if not fb:
        k["error"] = "Cần tên Facebook."
    elif gm and not GMAIL_RE.match(gm):
        k["error"] = "Gmail chưa đúng dạng."
    elif not gm and h.gmail:
        k["error"] = "Cần Gmail."
    elif rd is None:
        k["error"] = "Cần ngày đăng ký."
    elif sd is not None and sd < rd:
        k["error"] = "Ngày bắt đầu đang trước ngày đăng ký."
    elif sd is None and h.res:
        k["error"] = "Học viên đã có bảo lưu, không bỏ trống ngày bắt đầu được."
    elif sd is not None and any(b.s < sd for b in h.res):
        k["error"] = "Có đợt bảo lưu bắt đầu trước ngày bắt đầu học mới."
    elif phone and not PHONE_RE.match(phone):
        k["error"] = "Số điện thoại chưa đúng (10 số, bắt đầu bằng 0)."
    elif sd is not None and sd != h.sd:
        x = overlap(w, sd, h.goi, gm or h.gmail, h, None)
        if x:
            k["error"] = x
    if not k["error"]:
        k["error"] = chan_kich_hoat(w, h, rd, sd, T)
    if k["error"]:
        return k

    def d(t, a, b):
        if (a or "") != (b or ""):
            k["changes"].append(f"{t}: {a or '—'} → {b or '—'}")

    d("tên FB", h.fb, fb)
    d("SĐT", h.phone, phone)
    d("họ tên", h.full_name, (f.get("fullName") or "").strip())
    d("lộ trình", h.study_path, f.get("studyPath") or "")
    d("Gmail", h.gmail, gm)
    d("khoá học", h.course or "", f.get("course") or "")
    d("ngày đăng ký", fmt(h.rd), fmt(rd))
    d("ngày bắt đầu", "" if h.sd is None else fmt(h.sd), "" if sd is None else fmt(sd))
    if not k["changes"]:
        k["error"] = "Chưa thay đổi gì."
        k["noChange"] = True
        return k
    other = None
    if gm and gm.lower() != (h.gmail or "").lower():
        other = next((x for x in w.E.values() if x.id != h.id and x.sid != h.sid and x.gmail.lower() == gm.lower()), None)
        if other:
            k["warnings"].append(f"Gmail này đang thuộc hồ sơ {other.code}. Lưu xong, hai hồ sơ sẽ gộp chung một học viên.")
    k["mergeInto"] = other.sid if other else None
    old_end = h.end()
    g = h.pkg
    new_end = None if sd is None else (
        sd + g["days"] + (h.bonus if h.bonus is not None else g["bonus"]) + sum(x.days for x in h.extras) + (h.tla() if g["res"] else 0)
    )
    k["endOld"], k["endNew"] = old_end, new_end
    k["endOldText"], k["endNewText"] = fmt(old_end), fmt(new_end)
    if sd != h.sd and sd is not None and sd >= T:
        k["warnings"].append(f"CSKH sẽ nhắc học ngày {fmt_s(sd)}." if sd - rd >= 3 else "Bắt đầu chưa tới 3 ngày sau đăng ký: CSKH không nhắc học.")
    k["rd"], k["sd"], k["gmail"], k["phone"], k["fb"] = rd, sd, gm, phone, fb
    return k


# ---------------------------------------------------------------- bảo lưu
def res_block(h: Enr, T: int) -> str | None:
    if not h.pkg["res"]:
        co = ", ".join(k for k, v in PACKAGES.items() if v["res"])  # 15/12: DH cũng được, không viết cứng 20W
        return f"Gói {h.goi} không có quyền bảo lưu. Chỉ gói {co} được bảo lưu."
    if h.sd is None:
        return "Học viên chưa kích hoạt khoá học."
    if h.sd > T:
        return (f'Học viên chưa bắt đầu học (hẹn ngày {fmt(h.sd)}). Học viên "Đã hẹn ngày học" không cần bảo lưu: chỉ cần dời ngày hẹn. '
                'Muốn dời ngày học thì vào trang học viên, bấm "Sửa hồ sơ" và đổi ngày bắt đầu.')
    if T > h.end():
        return f"Khoá học đã hết hạn ngày {fmt(h.end())}."
    return None


def check_reservation(h: Enr, s_iso: str | None, e_iso: str | None, T: int) -> dict:
    r = {"error": None, "days": None, "late": False, "over": False}
    b = res_block(h, T)
    if b:
        r["error"] = b
        r["blocked"] = True
        return r
    s, e = _day(s_iso), _day(e_iso)
    if s is None or e is None:
        return r
    if e <= s:
        r["error"] = "Ngày kết thúc phải sau ngày bắt đầu."
        return r
    if s > h.end():
        r["error"] = f"Ngày bắt đầu sau ngày hết hạn khoá ({fmt(h.end())})."
        return r
    rs = h.res_sorted()
    tr = next((x for x in rs if s < x.e and x.s < e), None)
    if tr:
        r["error"] = f"Trùng với đợt {rs.index(tr) + 1} ({fmt_s(tr.s)}–{fmt_s(tr.e)})."
        return r
    if e - s < RES_MIN:
        r["error"] = f"Bảo lưu tối thiểu {RES_MIN} ngày, đợt này mới {e - s} ngày. Chọn đến ngày {fmt(s + RES_MIN)} trở đi."
        return r
    used = h.tla()
    r.update(days=e - s, late=s < T, over=used + e - s > RES_MAX, used=used, after=used + e - s,
             endOld=h.end(), endNew=h.end() + (e - s), endOldText=fmt(h.end()), endNewText=fmt(h.end() + e - s), s=s, e=e)
    return r


def check_res_edit(h: Enr, rid: int, s_iso: str | None, e_iso: str | None) -> dict:
    rs = h.res_sorted()
    b = next((x for x in rs if x.id == rid), None)
    k: dict = {"error": None}
    if not b:
        k["error"] = "Không thấy đợt bảo lưu này."
        return k
    s, e = _day(s_iso), _day(e_iso)
    if s is None or e is None:
        k["error"] = "Chọn đủ hai ngày."
        return k
    if e <= s:
        k["error"] = "Ngày kết thúc phải sau ngày bắt đầu."
        return k
    tr = next((x for x in rs if x.id != rid and not x.pending and s < x.e and x.s < e), None)
    if tr:
        k["error"] = f"Trùng với đợt {rs.index(tr) + 1} ({fmt_s(tr.s)}–{fmt_s(tr.e)})."
        return k
    cu = h.tla()
    moi = cu - b.days + (e - s)
    if moi > max(RES_MAX, cu):
        k["error"] = f"Sau khi sửa là {moi}/{RES_MAX} ngày, vượt quyền. Cần quản lý duyệt."
        return k
    if s == b.s and e == b.e:
        k["error"] = "Ngày chưa thay đổi."
        return k
    if e - s < RES_MIN:
        k["error"] = f"Sau khi sửa chỉ còn {e - s} ngày, bảo lưu tối thiểu {RES_MIN} ngày. Hỏi học viên có huỷ đợt này không, đồng ý thì xoá đợt."
        return k
    k.update(days=e - s, oldDays=b.days, endOld=h.end(), endNew=h.end() - b.days + (e - s), total=moi, s=s, e=e, index=rs.index(b) + 1, res=b)
    k["endOldText"], k["endNewText"] = fmt(k["endOld"]), fmt(k["endNew"])
    return k


# ---------------------------------------------------------------- cộng ngày
def check_extra(h: Enr, days, reason: str) -> dict:
    try:
        n = int(days)
    except (TypeError, ValueError):
        n = 0
    if n < 1 or n > 365:
        return {"error": "Số ngày từ 1 đến 365."}
    if not (reason or "").strip():
        return {"error": "Cần lý do."}
    if h.sd is None:
        return {"error": "Học viên chưa kích hoạt, chưa cộng được."}
    e0 = h.end()
    return {"error": None, "days": n, "endOld": e0, "endNew": e0 + n, "endOldText": fmt(e0), "endNewText": fmt(e0 + n)}


# ---------------------------------------------------------------- đổi Gmail
def check_gmail(w: World, c: Enr, new: str, reason: str, T: int) -> dict:
    gm, cu = (new or "").strip(), (c.gmail or "").strip()
    k: dict = {"warnings": [], "error": None}
    if not gm:
        k["error"] = ""
    elif not GMAIL_RE.match(gm):
        k["error"] = "Gmail chưa đúng dạng."
    elif gm.lower() == cu.lower():
        k["error"] = "Gmail mới đang trùng Gmail cũ."
    elif not (reason or "").strip():
        k["error"] = "Cần ghi lý do (học viên báo thế nào)."
    if k["error"] is not None:
        return k
    ds = w.person(c.sid)
    t = next((x for x in w.E.values() if x.sid != c.sid and x.gmail.strip().lower() == gm.lower()), None)
    if t:
        k["warnings"].append(f"Gmail này đang thuộc hồ sơ {t.code} ({t.status(T)[0].lower()}). Lưu xong, hai hồ sơ sẽ gộp chung một học viên.")
    k["mergeInto"] = t.sid if t else None
    sua = [h for h in ds if h.gmail.strip().lower() == cu.lower() and (h.id == c.id or h.sd is None or h.sd >= T or (h.end() or 0) >= T)]
    k["targets"] = [h.code for h in sua]
    k["targetIds"] = [h.id for h in sua]
    k["grant"] = any(h.status(T)[0] in ("Đang học", "Sắp hết hạn", "Hết hạn hôm nay") for h in sua)
    k["currentStatus"] = c.status(T)[0]
    return k


# ---------------------------------------------------------------- cộng ngày hàng loạt
def pick_bulk(w: World, f: dict) -> dict:
    from .rules import fold

    r: dict = {"targets": [], "dup": [], "missing": [], "inactive": [], "error": ""}
    why = fold(f.get("reason") or "").strip()
    cand: list[Enr] = []
    if f.get("mode", "range") == "range":
        A, B = _day(f.get("from")), _day(f.get("to"))
        if A is None or B is None:
            r["error"] = "Chọn khoảng ngày."
            return r
        if B < A:
            r["error"] = '"Đến ngày" phải sau "Từ ngày".'
            return r
        goi = set(f.get("packages") or PACKAGES.keys())
        skip_res = bool(f.get("skipReserved"))
        cand = [h for h in w.E.values() if h.goi in goi and h.sd is not None and h.sd <= B and h.end() >= A
                and not (skip_res and any(not b.pending and b.s <= A and b.e > B for b in h.res))]
    else:
        codes = list(dict.fromkeys(re.findall(r"[A-Z]\d{5}", (f.get("codes") or "").upper())))
        if not codes:
            r["error"] = "Dán ít nhất một mã khoá."
            return r
        for m in codes:
            t = [h for h in w.E.values() if h.base == m]
            if not t:
                r["missing"].append(m)
            for h in t:
                (r["inactive"] if h.sd is None else cand).append(h)
    for h in cand:
        (r["dup"] if why and any(fold(x.reason).strip() == why for x in h.extras) else r["targets"]).append(h)
    return r  # giữ thứ tự sheet như chonCong bản gốc
