"""Nạp dữ liệu từ file HTML cũ (Ho-so-hoc-vien-DU-LIEU-THAT.html) vào MySQL.

Cách chạy (trong thư mục backend):
    uv run python -m scripts.import_html "/đường/dẫn/Ho-so-hoc-vien-DU-LIEU-THAT.html" --reset

--reset   xoá hết bảng rồi tạo lại (mất mọi thay đổi đã làm trên web).
Không có --reset mà cơ sở dữ liệu đã có hồ sơ thì script dừng, để không ghi đè.

Lần đầu chạy, script tạo mã đăng nhập 6 số cho từng nhân sự và ghi vào backend/ma-dang-nhap.txt
(chỉ người dùng máy này đọc được). Phát mã cho từng người xong thì xoá file đó.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
from collections import defaultdict
from pathlib import Path

from sqlalchemy import func, insert, select

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import app.models_all  # noqa: E402,F401  (nạp đủ bảng của mọi công cụ trước create_all)
from app.core import models as CM  # noqa: E402
from app.core.db import Base, SessionLocal, engine  # noqa: E402
from app.ho_so import models as M  # noqa: E402
from app.ho_so.rules import COURSES, PACKAGES, STUDY_PATHS, n2d  # noqa: E402
from app.core.security import hash_code, new_code  # noqa: E402

BACKEND = Path(__file__).resolve().parent.parent

# Nhân sự (chép từ khối NHAN_SU_CHUNG của bản HTML). id cố định, không bao giờ đổi.
STAFF = [
    ("NS01", "Trần Huy", "Huy", "gv", "gv", None),
    ("NS02", "Thành Vinh", "Th.Vinh", "gv", "gv", None),
    ("NS03", "Đức Hiếu", "Hiếu", "gv", "gv", None),
    ("NS04", "Vĩnh Thiệu", "Thiệu", "gv", "gv", None),
    ("NS05", "Phú Trung", "Trung", "gv", "gv", None),
    ("NS06", "Tuấn Vinh", "T.Vinh", "gv", "gv", None),
    ("NS07", "Minh Thư", "Thư", "gv", "gv", None),
    ("NS08", "Gia Hoà", "Hoà", "gv", "gv", None),
    ("NS09", "Xuân Nhiên", "Nhiên", "gv", "gv", None),
    ("NS10", "Công Nguyên", "Nguyên", "gv", "gv", None),
    ("NS11", "Ngọc Mỹ", "Mỹ", "gv", "gv", None),
    ("NS12", "Thầy Minh", None, "ql", "ql", None),
    ("NS13", "Dũng", None, "ql", "ql", None),
    ("NS14", "CSKH 1", None, "cskh", None, None),
    ("NS15", "CSKH 2", None, "cskh", None, None),
    ("NS16", "Sales 1", None, "sales", None, "sales"),
    ("NS17", "Sales 2", None, "sales", None, "sales"),
]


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
        raise SystemExit("Không thấy window.DU_LIEU_THAT trong file.")
    return du, sales


def d(n):
    return n2d(n) if isinstance(n, int) else None


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("html", type=Path)
    ap.add_argument("--reset", action="store_true", help="xoá và tạo lại mọi bảng")
    a = ap.parse_args()

    D, S = read_blobs(a.html)
    print(f"Đọc được {len(D['hv'])} hồ sơ, {len((S or {}).get('ds', []))} đơn Sales.")

    if a.reset:
        Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)

    db = SessionLocal()
    if db.scalar(select(func.count()).select_from(M.Enrollment)):
        raise SystemExit("Cơ sở dữ liệu đã có hồ sơ. Muốn nạp lại từ đầu thì thêm --reset.")

    # ---- danh mục
    db.execute(insert(M.Package), [
        {"code": k, "days": v["days"], "bonus_days": v["bonus"], "allow_reservation": v["res"], "weeks_label": v["weeks"], "sort": i}
        for i, (k, v) in enumerate(PACKAGES.items())
    ])
    courses = list(COURSES) + sorted({r[4] for r in D["hv"] if r[4] and r[4] not in COURSES})
    db.execute(insert(M.Course), [
        {"name": c, "sort": i, "curriculum": D.get("td", {}).get("tenBan") if "NLCB" in c else None} for i, c in enumerate(courses)
    ])
    db.execute(insert(M.StudyPath), [{"code": c, "sort": i} for i, c in enumerate(STUDY_PATHS)])

    # ---- nhân sự + mã đăng nhập
    codes: dict[str, str] = {}
    taken: set[str] = set()
    rows = []
    for i, (sid, name, short, role, shift, asst) in enumerate(STAFF):
        c = new_code(taken)
        h = hash_code(c)
        taken.add(h)
        codes[sid] = c
        rows.append({"id": sid, "name": name, "short_name": short, "role": role, "shift_role": shift, "assistant_role": asst,
                     "login_code_hash": h, "failed_logins": 0, "active": True, "sort": i})
    db.execute(insert(CM.Staff), rows)

    # ---- gộp học viên: cùng Gmail, hoặc cặp mã đã xác minh (gop)
    parent: dict[str, str] = {}

    def find(k: str) -> str:
        while k in parent:
            k = parent[k]
        return k

    hv = D["hv"]
    seen: set[str] = set()
    recs = []
    for r in hv:
        (ma, fb, gmail, goi, khoa, loai, rd, sd, fp, them, bl, aq, ar, at, gc, blgc, m_sheet, a_sheet, ten, lotrinh, gc_ten, nguon) = r
        code = ma if ma not in seen else f"{ma} ({goi})"  # sheet có mã dùng lại ở 2 gói
        seen.add(code)
        key = (gmail or "").strip().lower() or "#" + code
        recs.append((code, ma[:6], key, r))
    by_base = defaultdict(list)
    for code, base, key, _ in recs:
        by_base[base].append(key)
    for a_, b_ in D.get("gop", []):
        if by_base.get(a_) and by_base.get(b_):
            ka, kb = find(by_base[a_][0]), find(by_base[b_][0])
            if ka != kb:
                parent[ka] = kb
    student_of: dict[str, int] = {}
    for _, _, key, _ in recs:
        root = find(key)
        if root not in student_of:
            student_of[root] = len(student_of) + 1
    now = dt.datetime.now()
    db.execute(insert(M.Student), [{"id": i, "created_at": now} for i in student_of.values()])

    snap_day = D["ngay"]
    enr_rows, extra_rows, res_rows, rem_rows = [], [], [], []
    for eid, (code, base, key, r) in enumerate(recs, start=1):
        (ma, fb, gmail, goi, khoa, loai, rd, sd, fp, them, bl, aq, ar, at, gc, blgc, m_sheet, a_sheet, ten, lotrinh, gc_ten, nguon) = r
        rd = rd if rd is not None else (sd if sd is not None else snap_day)
        enr_rows.append({
            "id": eid, "code": code, "base_code": base, "student_id": student_of[find(key)], "fb_name": fb or "(chưa có tên FB)",
            "full_name": ten or "", "gmail": (gmail or "").strip(), "phone": "", "package_code": goi, "course_name": khoa or None,
            "study_path": lotrinh or "", "reg_type": "renewal" if loai == "Gia hạn" else "first",
            "registered_on": d(rd), "start_on": d(sd), "bonus_days": fp,
            "sheet_note": gc or "", "sheet_reservation_note": blgc or "", "sheet_name_note": gc_ten or "",
            "sheet_renewal": at, "sheet_status": a_sheet or None, "sheet_row": m_sheet, "legacy_book": nguon or "",
            "created_via": "sheet", "created_by": "sheet", "created_at": now, "updated_at": now,
        })
        tot_extra = 0
        for k, n, why in them:
            extra_rows.append({"enrollment_id": eid, "kind": k, "days": n, "reason": why or "", "added_on": None, "source": "sheet"})
            tot_extra += n
        tla = 0
        for s, e in bl:
            res_rows.append({"enrollment_id": eid, "start_on": d(s), "end_on": d(e), "status": "approved", "locked_on": d(s), "source": "sheet"})
            tla += e - s
        if sd is not None:
            g = PACKAGES[goi]
            end = sd + g["days"] + (fp if fp is not None else g["bonus"]) + tot_extra + (tla if g["res"] else 0)
            if aq is not None:
                rem_rows.append({"enrollment_id": eid, "task_key": f"l1@{n2d(end).isoformat()}", "done_on": d(aq), "source": "sheet", "marked_by": "sheet"})
            if ar is not None:
                rem_rows.append({"enrollment_id": eid, "task_key": f"l2@{n2d(end).isoformat()}", "done_on": d(ar), "source": "sheet", "marked_by": "sheet"})
    db.execute(insert(M.Enrollment), enr_rows)
    db.execute(insert(M.ExtraDay), extra_rows)
    db.execute(insert(M.Reservation), res_rows)
    if rem_rows:
        db.execute(insert(M.Reminder), rem_rows)
    codes_set = {r["code"] for r in enr_rows}
    print(f"  {len(enr_rows)} mã khoá · {len(student_of)} học viên · {len(res_rows)} đợt bảo lưu · {len(extra_rows)} lần cộng ngày · {len(rem_rows)} lần đã nhắc (sheet)")

    # ---- Pancake
    pk_rows, ph_rows = [], []
    for code, (name, tag, page, phones, conv) in D.get("pk", {}).items():
        if code not in codes_set:
            continue
        pk_rows.append({"enrollment_code": code, "customer_name": name or "", "reservation_tag": bool(tag), "page": page or "LON", "conversation_id": conv or ""})
        for p in sorted(set(phones or [])):
            ph_rows.append({"enrollment_code": code, "phone": p})
    if pk_rows:
        db.execute(insert(M.PancakeLink), pk_rows)
    if ph_rows:
        db.execute(insert(M.PancakePhone), ph_rows)

    sp = set()
    for gk, phones in D.get("sdtS", {}).items():
        for g in str(gk).split("\n"):
            g = g.strip().lower()
            for p in phones:
                if g:
                    sp.add((g, p))
    if sp:
        db.execute(insert(M.SalesPhone), [{"gmail": g, "phone": p} for g, p in sorted(sp)])

    if D.get("den"):
        db.execute(insert(M.ReminderSignal), [
            {"base_code": ma[:6], "kind": k, "day": d(day), "staff_message": bool(nv), "matched": bool(kh), "matched_on": d(nk), "bulk": bool(lo)}
            for ma, k, day, nv, kh, nk, lo in D["den"]
        ])
    gh = D.get("gh") or {}
    gh_rows = [{"base_code": ma[:6], "day": dt.date.fromisoformat(x[0]), "kind": x[1]} for ma, ds in gh.get("ma", {}).items() for x in ds]
    if gh_rows:
        db.execute(insert(M.RenewalSignal), gh_rows)
    if D.get("gop"):
        db.execute(insert(M.MergePair), [{"code_a": x, "code_b": y} for x, y in {tuple(p) for p in D["gop"]}])

    td = D.get("td") or {}
    if td:
        db.execute(insert(M.CurriculumLesson), [{"no": k, "name": v.get("ten", ""), "chapter": v.get("chuong"), "grade": v.get("grade")} for k, v in td.get("baiHoc", {}).items()])
        db.execute(insert(M.CurriculumItem), [{"code": k, "name": v.get("ten", ""), "location": v.get("vt", ""), "lesson_no": v.get("bh")} for k, v in td.get("muc", {}).items()])
        pe = [{"enrollment_code": ma, "first_on": dt.date.fromisoformat(a1), "last_on": dt.date.fromisoformat(b1), "days": n, "ref": k}
              for ma, ds in td.get("ma", {}).items() for a1, b1, n, k in ds]
        for i in range(0, len(pe), 5000):
            db.execute(insert(M.ProgressEvent), pe[i : i + 5000])

    dx = D.get("dx") or {}
    if dx.get("ds"):
        db.execute(insert(M.ReservationSuggestion), [{"conversation_id": x["conv"], "page": x.get("page", "LON"), "codes": x["ma"], "messages": x["tin"]} for x in dx["ds"]])

    if S:
        so, seen_ref = [], set()
        for closed, seller, status, name, ctype, phone, gmail, tuan, ref in S.get("ds", []):
            if ref in seen_ref:
                continue
            seen_ref.add(ref)
            so.append({"sheet_ref": ref, "closed_on": d(closed), "seller": seller or "", "status": status or "", "customer_name": name or "",
                       "customer_type": ctype or "", "phone": phone or "", "gmail": gmail or "", "package_label": tuan or ""})
        db.execute(insert(M.SalesOrder), so)

    snaps = {
        "main": {"ngay": snap_day, "maMax": D.get("maMax"), "nguon": a.html.name, "nap_luc": now.isoformat(timespec="seconds")},
        "den": {"tu": D.get("denTu"), "den": D.get("denDen"), "doc": D.get("denDoc")},
        "td": {k: td.get(k) for k in ("ban", "tenBan", "chuaDuyet", "luc", "daQuet", "tong")},
        "gh": {k: gh.get(k) for k in ("luc", "daQuet", "truoc", "sau")},
        "dx": {k: dx.get(k) for k in ("luc", "soNgay", "tuNgay")},
        "sales": {k: (S or {}).get(k) for k in ("luc", "docLuc", "tu", "tab")},
    }
    db.execute(insert(M.DataSnapshot), [{"key": k, "value": v} for k, v in snaps.items()])
    db.commit()

    out = BACKEND / "ma-dang-nhap.txt"
    old = os.umask(0o077)
    try:
        with out.open("w", encoding="utf-8") as f:
            f.write("Mã đăng nhập 6 số (tạo lúc nạp dữ liệu). Gửi riêng cho từng người rồi XOÁ file này.\n\n")
            for sid, name, *_ in STAFF:
                f.write(f"{sid}  {name:<14} {codes[sid]}\n")
    finally:
        os.umask(old)
    print(f"Xong. Mã đăng nhập đã ghi vào {out}")


if __name__ == "__main__":
    main()
