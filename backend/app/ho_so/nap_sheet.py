"""Đọc bản HTML dữ liệu sheet (Ho-so-hoc-vien-DU-LIEU-THAT.html) thành các dòng sẵn để ghi MySQL.

Dùng chung cho hai đường:
  - scripts/import_html.py  nạp từ đầu (xoá hết, tạo lại) — nap_moi()
  - scripts/nap_lai.py      nạp cập nhật mỗi ngày, giữ mọi thứ người dùng đã sửa trên web — xem nap_lai.py

Mỗi mã khoá nạp từ sheet có một "bản sheet lần trước" (bảng sheet_baselines). Lần nạp sau so ba phía:
sheet lần trước · sheet mới · dữ liệu đang có. Sheet đổi mà web chưa sửa thì lấy sheet; web đã sửa thì giữ web.
"""
from __future__ import annotations

import datetime as dt
import json
from collections import defaultdict
from pathlib import Path

from sqlalchemy import insert
from sqlalchemy.orm import Session

from . import models as M
from .rules import COURSES, PACKAGES, STUDY_PATHS, n2d

# Ô người dùng sửa được trên web (sửa hồ sơ, đổi Gmail): so ba phía.
EDITABLE = ("fb_name", "full_name", "gmail", "study_path", "course_name", "registered_on", "start_on")
# Ô chỉ sheet ghi (web không sửa được): luôn lấy theo sheet mới.
SHEET_ONLY = ("base_code", "package_code", "reg_type", "bonus_days", "sheet_note", "sheet_reservation_note", "sheet_name_note",
              "sheet_renewal", "sheet_status", "sheet_row", "legacy_book")
DATE_FIELDS = ("registered_on", "start_on")
# Ô thuần sheet (đối chiếu): hồ sơ tạo trên web mà sheet có thêm cùng mã thì chỉ lấy các ô này từ sheet;
# gói, loại đăng ký, ưu đãi… giữ theo web.
SHEET_NOTES = ("sheet_note", "sheet_reservation_note", "sheet_name_note", "sheet_renewal", "sheet_status", "sheet_row", "legacy_book")


def read_blobs(path: Path) -> tuple[dict, dict | None]:
    """Lấy window.DU_LIEU_THAT và window.DON_SALES ra khỏi file HTML."""
    du = sales = None
    with path.open(encoding="utf-8") as f:
        for line in f:
            if du is None and line.startswith("<script>window.DU_LIEU_THAT="):
                du = json.loads(line[line.index("{") : line.rindex("}") + 1])
            elif sales is None and line.startswith("<script>/*DON_SALES*/window.DON_SALES="):
                sales = json.loads(line[line.index("{") : line.rindex("}") + 1])
            if du is not None and sales is not None:
                break
    if du is None:
        raise ValueError("Không thấy window.DU_LIEU_THAT trong file.")
    return du, sales


def _d(n):
    return n2d(n) if isinstance(n, int) else None


# ---------------------------------------------------------------- hồ sơ
def doc_ho_so(D: dict) -> list[dict]:
    """Mỗi dòng sheet → {code, base, key (Gmail hoặc #mã), f (các ô), res, extra, rem}. Ngày là dt.date."""
    seen: set[str] = set()
    snap_day = D["ngay"]
    out = []
    for r in D["hv"]:
        (ma, fb, gmail, goi, khoa, loai, rd, sd, fp, them, bl, aq, ar, at, gc, blgc, m_sheet, a_sheet, ten, lotrinh, gc_ten, nguon) = r
        code = ma if ma not in seen else f"{ma} ({goi})"  # sheet có mã dùng lại ở 2 gói
        seen.add(code)
        key = (gmail or "").strip().lower() or "#" + code
        rd = rd if rd is not None else (sd if sd is not None else snap_day)
        f = {
            "base_code": ma[:6], "fb_name": fb or "(chưa có tên FB)", "full_name": ten or "", "gmail": (gmail or "").strip(),
            "package_code": goi, "course_name": khoa or None, "study_path": lotrinh or "",
            "reg_type": "renewal" if loai == "Gia hạn" else "first", "registered_on": _d(rd), "start_on": _d(sd), "bonus_days": fp,
            "sheet_note": gc or "", "sheet_reservation_note": blgc or "", "sheet_name_note": gc_ten or "",
            "sheet_renewal": at, "sheet_status": a_sheet or None, "sheet_row": m_sheet, "legacy_book": nguon or "",
        }
        extra = [(k, n, why or "") for k, n, why in them]
        res = [(n2d(s), n2d(e)) for s, e in bl]
        rem = []
        if sd is not None:
            g = PACKAGES[goi]
            end = sd + g["days"] + (fp if fp is not None else g["bonus"]) + sum(n for _, n, _ in extra) + (sum(e - s for s, e in bl) if g["res"] else 0)
            if aq is not None:
                rem.append((f"l1@{n2d(end).isoformat()}", n2d(aq)))
            if ar is not None:
                rem.append((f"l2@{n2d(end).isoformat()}", n2d(ar)))
        out.append({"code": code, "base": ma[:6], "key": key, "f": f, "res": res, "extra": extra, "rem": rem})
    return out


def nhom_hoc_vien(recs: list[dict], gop: list) -> dict[str, str]:
    """Gộp học viên: cùng Gmail, hoặc cặp mã đã xác minh (gop). Trả {mã khoá: khoá gốc của nhóm}."""
    parent: dict[str, str] = {}

    def find(k: str) -> str:
        while k in parent:
            k = parent[k]
        return k

    by_base = defaultdict(list)
    for r in recs:
        by_base[r["base"]].append(r["key"])
    for a_, b_ in gop or []:
        if by_base.get(a_) and by_base.get(b_):
            ka, kb = find(by_base[a_][0]), find(by_base[b_][0])
            if ka != kb:
                parent[ka] = kb
    return {r["code"]: find(r["key"]) for r in recs}


def ten_khoa(D: dict) -> list[str]:
    return list(COURSES) + sorted({r[4] for r in D["hv"] if r[4] and r[4] not in COURSES})


def giao_trinh(D: dict, ten: str) -> str | None:
    return D.get("td", {}).get("tenBan") if "NLCB" in ten else None


# ---------------------------------------------------------------- bản sheet lần trước
def baseline_of(rec: dict) -> dict:
    """Bản sheet của một mã khoá, dạng JSON (ngày = chuỗi ISO)."""
    return {
        "f": {k: (v.isoformat() if isinstance(v, dt.date) else v) for k, v in rec["f"].items() if k in EDITABLE},
        "res": [[s.isoformat(), e.isoformat()] for s, e in rec["res"]],
        "extra": [list(x) for x in rec["extra"]],
        "rem": [[k, d.isoformat()] for k, d in rec["rem"]],
    }


# ---------------------------------------------------------------- dữ liệu ngoài (chỉ đọc, thay hết mỗi lần nạp)
def du_lieu_ngoai(D: dict, S: dict | None, codes: set[str]) -> list[tuple[type, list[dict]]]:
    """Các bảng máy quét Pancake / sheet Sales ghi. Thứ tự = thứ tự ghi."""
    out: list[tuple[type, list[dict]]] = []
    pk_rows, ph_rows = [], []
    for code, (name, tag, page, phones, conv) in D.get("pk", {}).items():
        if code not in codes:
            continue
        pk_rows.append({"enrollment_code": code, "customer_name": name or "", "reservation_tag": bool(tag), "page": page or "LON", "conversation_id": conv or ""})
        for p in sorted(set(phones or [])):
            ph_rows.append({"enrollment_code": code, "phone": p})
    out += [(M.PancakeLink, pk_rows), (M.PancakePhone, ph_rows)]

    sp = set()
    for gk, phones in D.get("sdtS", {}).items():
        for g in str(gk).split("\n"):
            g = g.strip().lower()
            for p in phones:
                if g:
                    sp.add((g, p))
    out.append((M.SalesPhone, [{"gmail": g, "phone": p} for g, p in sorted(sp)]))

    out.append((M.ReminderSignal, [
        {"base_code": ma[:6], "kind": k, "day": _d(day), "staff_message": bool(nv), "matched": bool(kh), "matched_on": _d(nk), "bulk": bool(lo)}
        for ma, k, day, nv, kh, nk, lo in D.get("den") or []
    ]))
    gh = D.get("gh") or {}
    out.append((M.RenewalSignal, [{"base_code": ma[:6], "day": dt.date.fromisoformat(x[0]), "kind": x[1]} for ma, ds in gh.get("ma", {}).items() for x in ds]))
    out.append((M.MergePair, [{"code_a": x, "code_b": y} for x, y in sorted({tuple(p) for p in D.get("gop") or []})]))

    td = D.get("td") or {}
    out.append((M.CurriculumLesson, [{"no": k, "name": v.get("ten", ""), "chapter": v.get("chuong"), "grade": v.get("grade")} for k, v in td.get("baiHoc", {}).items()]))
    out.append((M.CurriculumItem, [{"code": k, "name": v.get("ten", ""), "location": v.get("vt", ""), "lesson_no": v.get("bh")} for k, v in td.get("muc", {}).items()]))
    out.append((M.ProgressEvent, [{"enrollment_code": ma, "first_on": dt.date.fromisoformat(a1), "last_on": dt.date.fromisoformat(b1), "days": n, "ref": k}
                                  for ma, ds in td.get("ma", {}).items() for a1, b1, n, k in ds]))

    dx = D.get("dx") or {}
    out.append((M.ReservationSuggestion, [{"conversation_id": x["conv"], "page": x.get("page", "LON"), "codes": x["ma"], "messages": x["tin"]} for x in dx.get("ds") or []]))

    so, seen_ref = [], set()
    for closed, seller, status, name, ctype, phone, gmail, tuan, ref in (S or {}).get("ds", []):
        if ref in seen_ref:
            continue
        seen_ref.add(ref)
        so.append({"sheet_ref": ref, "closed_on": _d(closed), "seller": seller or "", "status": status or "", "customer_name": name or "",
                   "customer_type": ctype or "", "phone": phone or "", "gmail": gmail or "", "package_label": tuan or ""})
    out.append((M.SalesOrder, so))
    return out


def snapshots(D: dict, S: dict | None, nguon: str, now: dt.datetime) -> dict[str, dict]:
    td, gh, dx = D.get("td") or {}, D.get("gh") or {}, D.get("dx") or {}
    return {
        "main": {"ngay": D["ngay"], "maMax": D.get("maMax"), "nguon": nguon, "nap_luc": now.isoformat(timespec="seconds")},
        "den": {"tu": D.get("denTu"), "den": D.get("denDen"), "doc": D.get("denDoc")},
        "td": {k: td.get(k) for k in ("ban", "tenBan", "chuaDuyet", "luc", "daQuet", "tong")},
        "gh": {k: gh.get(k) for k in ("luc", "daQuet", "truoc", "sau")},
        "dx": {k: dx.get(k) for k in ("luc", "soNgay", "tuNgay", "bai")},
        "sales": {k: (S or {}).get(k) for k in ("luc", "docLuc", "tu", "tab")},
    }


def _ghi(db: Session, model: type, rows: list[dict], step: int = 5000) -> None:
    for i in range(0, len(rows), step):
        db.execute(insert(model), rows[i : i + step])


# ---------------------------------------------------------------- nạp từ đầu (cơ sở dữ liệu trống)
def nap_moi(db: Session, D: dict, S: dict | None, nguon: str, now: dt.datetime) -> dict:
    """Ghi toàn bộ dữ liệu sheet vào cơ sở dữ liệu TRỐNG (chưa có hồ sơ). Không đụng nhân sự. Chưa commit."""
    _ghi(db, M.Package, [
        {"code": k, "days": v["days"], "bonus_days": v["bonus"], "allow_reservation": v["res"], "weeks_label": v["weeks"], "sort": i}
        for i, (k, v) in enumerate(PACKAGES.items())
    ])
    _ghi(db, M.Course, [{"name": c, "sort": i, "curriculum": giao_trinh(D, c)} for i, c in enumerate(ten_khoa(D))])
    _ghi(db, M.StudyPath, [{"code": c, "sort": i} for i, c in enumerate(STUDY_PATHS)])

    recs = doc_ho_so(D)
    group = nhom_hoc_vien(recs, D.get("gop"))
    student_of: dict[str, int] = {}
    for r in recs:
        root = group[r["code"]]
        if root not in student_of:
            student_of[root] = len(student_of) + 1
    _ghi(db, M.Student, [{"id": i, "created_at": now} for i in student_of.values()])

    enr_rows, extra_rows, res_rows, rem_rows = [], [], [], []
    for eid, r in enumerate(recs, start=1):
        enr_rows.append({"id": eid, "code": r["code"], "student_id": student_of[group[r["code"]]], "phone": "", **r["f"],
                         "created_via": "sheet", "created_by": "sheet", "created_at": now, "updated_at": now})
        extra_rows += [{"enrollment_id": eid, "kind": k, "days": n, "reason": why, "added_on": None, "source": "sheet"} for k, n, why in r["extra"]]
        res_rows += [{"enrollment_id": eid, "start_on": s, "end_on": e, "status": "approved", "locked_on": s, "source": "sheet"} for s, e in r["res"]]
        rem_rows += [{"enrollment_id": eid, "task_key": k, "done_on": d, "source": "sheet", "marked_by": "sheet"} for k, d in r["rem"]]
    _ghi(db, M.Enrollment, enr_rows)
    _ghi(db, M.ExtraDay, extra_rows)
    _ghi(db, M.Reservation, res_rows)
    _ghi(db, M.Reminder, rem_rows)
    _ghi(db, M.SheetBaseline, [{"code": r["code"], "data": baseline_of(r)} for r in recs])

    codes = {r["code"] for r in recs}
    for model, rows in du_lieu_ngoai(D, S, codes):
        _ghi(db, model, rows)
    _ghi(db, M.DataSnapshot, [{"key": k, "value": v} for k, v in snapshots(D, S, nguon, now).items()])
    return {"enrollments": len(enr_rows), "students": len(student_of), "reservations": len(res_rows), "extra_days": len(extra_rows), "reminders": len(rem_rows)}
