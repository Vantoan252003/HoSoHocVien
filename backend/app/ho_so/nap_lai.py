"""Nạp cập nhật dữ liệu sheet vào cơ sở dữ liệu đang chạy (13/12, BÍ THƯ giao: app cần khớp thực tế để thầy thử).

KHÔNG xoá lại từ đầu. Giữ nguyên mọi thứ người dùng làm trên web:
  ghi chú, đổi Gmail, sửa hồ sơ, bảo lưu/cộng ngày tạo hay sửa trên web, đề nghị, dấu đã nhắc tay, giữ video,
  ẩn đề xuất, mã đã nhả, hồ sơ tạo trên web, nhân sự + mã đăng nhập, mọi bảng Đăng ký ca (ca_*), nhật ký.

Cách so (mỗi mã khoá, ba phía: sheet lần trước · sheet mới · đang có):
  - Ô sửa được trên web: sheet đổi VÀ ô đang có vẫn bằng sheet lần trước → lấy sheet mới; web đã sửa → giữ web.
  - Ô chỉ sheet ghi (gói, loại đăng ký, ghi chú sheet…): lấy sheet mới.
  - Bảo lưu / cộng ngày / đã nhắc từ sheet: chỉ áp phần sheet THÊM hoặc BỚT so với lần trước; dòng web đã sửa không đụng.
    Đợt sheet chồng ngày với đợt nhập / sửa trên web: giữ theo web, không thêm, ghi vào dòng thời gian của hồ sơ.
  - Mã mới trên sheet: thêm (trừ mã đã duyệt xoá trên web). Mã sheet bỏ: xoá nếu chưa ai đụng trên web, không thì giữ.
  - Dữ liệu máy quét (Pancake, Sales, tiến độ bài…): thay hết bằng bản mới.
Mọi thứ trong MỘT giao dịch: hỏng giữa chừng thì không ghi gì.
"""
from __future__ import annotations

import datetime as dt
from collections import Counter, defaultdict

from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.orm import Session

from ..core.models import AuditLog
from . import models as M
from .engine import bump_rev
from .nap_sheet import (
    DATE_FIELDS,
    EDITABLE,
    SHEET_NOTES,
    SHEET_ONLY,
    baseline_of,
    doc_ho_so,
    du_lieu_ngoai,
    giao_trinh,
    nhom_hoc_vien,
    snapshots,
    ten_khoa,
)
from .rules import PACKAGES, STUDY_PATHS


class LoiNap(Exception):
    """Dữ liệu mới trông bất thường: không nạp, giữ dữ liệu cũ."""


# Chặn an toàn: bản sheet mới ít hồ sơ hơn hẳn, hoặc sẽ xoá quá nhiều mã → coi là file hỏng.
TI_LE_TOI_THIEU = 0.9
XOA_TOI_DA = 50


def _js(v):
    return v.isoformat() if isinstance(v, dt.date) else v


def _baseline_from_db(e: M.Enrollment, res: list, extra: list, rem: list) -> dict:
    """Mã chưa có bản sheet lần trước (nạp từ trước 13/12): lấy phần đang có làm mốc (khi đó chưa ai sửa trên web)."""
    return {
        "f": {k: _js(getattr(e, k)) for k in EDITABLE},
        "res": [[r.start_on.isoformat(), r.end_on.isoformat()] for r in res if r.source == "sheet" and not r.edited],
        "extra": [[x.kind, x.days, x.reason] for x in extra if x.source == "sheet"],
        "rem": [[r.task_key, r.done_on.isoformat()] for r in rem if r.source == "sheet"],
    }


def _codes_touched_on_web(db: Session) -> set[int]:
    """Hồ sơ có dấu vết làm việc trên web: không tự xoá dù sheet đã bỏ."""
    ids: set[int] = set()
    for model in (M.Note, M.GmailChange, M.ExtraDayRequest, M.ActivationReopen):
        ids |= set(db.scalars(select(model.enrollment_id)))
    ids |= set(db.scalars(select(M.Reservation.enrollment_id).where(or_(M.Reservation.source == "web", M.Reservation.edited.is_(True)))))
    ids |= set(db.scalars(select(M.ExtraDay.enrollment_id).where(M.ExtraDay.source == "web")))
    ids |= set(db.scalars(select(M.Reminder.enrollment_id).where(M.Reminder.source == "manual")))
    ids |= {i for i in db.scalars(select(M.DeletionRequest.enrollment_id)) if i}
    ids |= {i for i in db.scalars(select(M.Enrollment.previous_enrollment_id)) if i}
    from .chuyen import HoSoChuyen

    ids |= set(db.scalars(select(HoSoChuyen.enrollment_id).where(HoSoChuyen.tt == "ok")))
    return ids


def cap_nhat(db: Session, D: dict, S: dict | None, nguon: str, now: dt.datetime) -> dict:
    """Nạp cập nhật. Chưa commit (người gọi commit, hoặc rollback khi chạy thử). Trả số đếm, không có dữ liệu học viên."""
    kq: Counter = Counter()
    recs = doc_ho_so(D)
    new_by_code = {r["code"]: r for r in recs}

    enr = {e.code: e for e in db.scalars(select(M.Enrollment))}
    sheet_codes = {c for c, e in enr.items() if e.created_via == "sheet"}
    if not recs or len(recs) < TI_LE_TOI_THIEU * len(sheet_codes):
        raise LoiNap(f"bản sheet mới chỉ có {len(recs)} mã, đang có {len(sheet_codes)} mã từ sheet")

    # ---- danh mục: chỉ thêm, không xoá
    have_pk = set(db.scalars(select(M.Package.code)))
    for i, (k, v) in enumerate(PACKAGES.items()):
        if k not in have_pk:
            db.add(M.Package(code=k, days=v["days"], bonus_days=v["bonus"], allow_reservation=v["res"], weeks_label=v["weeks"], sort=i))
    courses = {c.name: c for c in db.scalars(select(M.Course))}
    nxt = (max((c.sort for c in courses.values()), default=-1)) + 1
    for name in ten_khoa(D):
        if name not in courses:
            db.add(M.Course(name=name, sort=nxt, curriculum=giao_trinh(D, name)))
            nxt += 1
        elif "NLCB" in name and giao_trinh(D, name) and courses[name].curriculum != giao_trinh(D, name):
            courses[name].curriculum = giao_trinh(D, name)
    have_sp = set(db.scalars(select(M.StudyPath.code)))
    for i, c in enumerate(STUDY_PATHS):
        if c not in have_sp:
            db.add(M.StudyPath(code=c, sort=i))
    db.flush()

    # ---- dữ liệu con đang có, gom theo hồ sơ
    res_of, extra_of, rem_of = defaultdict(list), defaultdict(list), defaultdict(list)
    for r in db.scalars(select(M.Reservation)):
        res_of[r.enrollment_id].append(r)
    for x in db.scalars(select(M.ExtraDay)):
        extra_of[x.enrollment_id].append(x)
    for r in db.scalars(select(M.Reminder)):
        rem_of[r.enrollment_id].append(r)
    base = {b.code: b.data for b in db.scalars(select(M.SheetBaseline))}

    # ---- mã đang có trên cả hai
    xw_of: dict[str, list[int]] = {}
    for code, rec in new_by_code.items():
        e = enr.get(code)
        if e is None:
            continue
        # Hồ sơ tạo trên web (Sales bấm Tạo hồ sơ…) lần đầu gặp trên sheet: chưa có mốc ⇒ web là gốc.
        # Ô web đã có thì giữ, ô web để trống thì lấy sheet; bảo lưu/cộng ngày của sheet thêm vào nếu web chưa có.
        lan_dau_web = e.created_via == "web" and code not in base
        if lan_dau_web:
            b = {"f": {k: _js(getattr(e, k)) for k in EDITABLE}, "res": [], "extra": [], "rem": []}
            kq["ho_so_web_gap_tren_sheet"] += 1
        else:
            b = base.get(code) or _baseline_from_db(e, res_of[e.id], extra_of[e.id], rem_of[e.id])
        nb = baseline_of(rec)
        changed = False
        for k in EDITABLE:
            new, old, cur = nb["f"][k], b["f"].get(k), _js(getattr(e, k))
            if new == old:
                continue
            if lan_dau_web:
                if cur in (None, "") and new not in (None, ""):
                    setattr(e, k, rec["f"][k])
                    changed = True
                elif cur != new:
                    kq["giu_sua_web"] += 1
                continue
            if cur == old:
                setattr(e, k, rec["f"][k])
                changed = True
                if k == "start_on":  # giống sửa hồ sơ trên web: đổi ngày bắt đầu thì bỏ dấu "đã nhắc học"
                    for r in [r for r in rem_of[e.id] if r.task_key == "hoc"]:
                        db.delete(r)
                        rem_of[e.id].remove(r)
            elif cur != new:
                kq["giu_sua_web"] += 1
        for k in (SHEET_NOTES if e.created_via == "web" else SHEET_ONLY):
            if getattr(e, k) != rec["f"][k]:
                setattr(e, k, rec["f"][k])
                changed = True

        # bảo lưu từ sheet: phần thêm / bớt so với lần trước
        old_res, new_res = Counter(map(tuple, b["res"])), Counter(map(tuple, nb["res"]))
        for (s, en), n in (old_res - new_res).items():
            for _ in range(n):
                hit = next((r for r in res_of[e.id] if r.source == "sheet" and not r.edited and r.start_on.isoformat() == s and r.end_on.isoformat() == en), None)
                if hit:
                    db.execute(delete(M.Reminder).where(M.Reminder.enrollment_id == e.id, M.Reminder.task_key == f"bl:{hit.id}"))
                    rem_of[e.id] = [r for r in rem_of[e.id] if r.task_key != f"bl:{hit.id}"]
                    db.delete(hit)
                    res_of[e.id].remove(hit)
                    kq["bao_luu_bot"] += 1
                    changed = True
        for (s, en), n in (new_res - old_res).items():
            for _ in range(n):
                sd = dt.date.fromisoformat(s)
                same = [r for r in res_of[e.id] if r.start_on.isoformat() == s and r.end_on.isoformat() == en]
                if len(same) >= new_res[(s, en)]:
                    kq["bao_luu_da_co"] += 1  # web đã nhập đúng đợt này: không nhân đôi
                    continue
                ed = dt.date.fromisoformat(en)
                # 14/12: web đã nhập (hoặc đã sửa) một đợt chồng ngày với dòng này ⇒ giữ theo web, không thêm, để không cộng ngày hai lần
                chong = next((r for r in res_of[e.id] if (r.source == "web" or r.edited) and sd < r.end_on and r.start_on < ed), None)
                if chong:
                    db.add(AuditLog(day=now.date(), actor="Sheet", enrollment_code=code, action="reservation-sheet",
                                    detail=f"ghi bảo lưu {sd:%d/%m}–{ed:%d/%m}, khác đợt {chong.start_on:%d/%m}–{chong.end_on:%d/%m} trên web: giữ theo web"))
                    kq["bao_luu_giu_web"] += 1
                    continue
                r = M.Reservation(enrollment_id=e.id, start_on=sd, end_on=ed, status="approved", locked_on=sd, source="sheet")
                db.add(r)
                res_of[e.id].append(r)
                kq["bao_luu_them"] += 1
                changed = True

        # cộng ngày từ sheet
        old_x, new_x = Counter(map(tuple, b["extra"])), Counter(map(tuple, nb["extra"]))
        # dòng cộng ngày web đã được coi là trùng một dòng sheet (lưu trong mốc, "xw"): không dùng để khớp lần nữa
        khop_x = set((base.get(code) or {}).get("xw") or []) & {x.id for x in extra_of[e.id] if x.source == "web"}
        for (kind, days, why), n in (old_x - new_x).items():
            for _ in range(n):
                hit = next((x for x in extra_of[e.id] if x.source == "sheet" and x.kind == kind and x.days == days and x.reason == why), None)
                if hit:
                    db.delete(hit)
                    extra_of[e.id].remove(hit)
                    kq["cong_ngay_bot"] += 1
                    changed = True
        for (kind, days, why), n in (new_x - old_x).items():
            for _ in range(n):
                # web đã cộng đúng loại + số ngày (tay hoặc hàng loạt) mà chưa khớp dòng sheet nào: coi là cùng một lần, không nhân đôi
                twin = next((x for x in extra_of[e.id] if x.source == "web" and x.kind == kind and x.days == days and x.id not in khop_x), None)
                if twin is not None:
                    khop_x.add(twin.id)
                    kq["cong_ngay_da_co"] += 1
                    continue
                x = M.ExtraDay(enrollment_id=e.id, kind=kind, days=days, reason=why, added_on=None, source="sheet")
                db.add(x)
                extra_of[e.id].append(x)
                kq["cong_ngay_them"] += 1
                changed = True

        if khop_x:
            xw_of[code] = sorted(khop_x)

        # đã nhắc (sheet ghi ngày nhắc lần 1/2)
        old_r, new_r = Counter(map(tuple, b["rem"])), Counter(map(tuple, nb["rem"]))
        for (key, day), _n in (old_r - new_r).items():
            hit = next((r for r in rem_of[e.id] if r.source == "sheet" and r.task_key == key and r.done_on.isoformat() == day), None)
            if hit:
                db.delete(hit)
                rem_of[e.id].remove(hit)
                kq["da_nhac_bot"] += 1
                changed = True
        db.flush()
        for (key, day), _n in (new_r - old_r).items():
            if any(r.task_key == key for r in rem_of[e.id]):
                continue  # CSKH đã đánh dấu tay việc này: giữ dấu tay
            r = M.Reminder(enrollment_id=e.id, task_key=key, done_on=dt.date.fromisoformat(day), source="sheet", marked_by="sheet")
            db.add(r)
            rem_of[e.id].append(r)
            kq["da_nhac_them"] += 1
            changed = True
        if changed:
            kq["ho_so_doi"] += 1
    db.flush()

    # ---- mã mới trên sheet
    deleted_on_web = {c for c in db.scalars(select(M.DeletionRequest.code).where(M.DeletionRequest.status == "approved"))}
    group = nhom_hoc_vien(recs, D.get("gop"))
    # 19/12 Chuyển hồ sơ: khoá đã đổi người học (B, C) thì sheet vẫn ghi Gmail người cũ. Không lấy khoá đó làm mốc gom người,
    # kẻo lần gia hạn của người cũ (hay của người mới) về nhầm người.
    from .chuyen import HoSoChuyen

    chuyen_ok = list(db.scalars(select(HoSoChuyen).where(HoSoChuyen.tt == "ok", HoSoChuyen.loai.in_(["B", "C"])).order_by(HoSoChuyen.id)))
    da_doi_nguoi = {x.enrollment_id for x in chuyen_ok}
    sid_of_group: dict[str, int] = {}
    for code, e in enr.items():
        if code in group and e.id not in da_doi_nguoi:
            sid_of_group.setdefault(group[code], e.student_id)
    sid_of_gmail = {}
    for e in enr.values():
        if e.id in da_doi_nguoi:
            continue
        g = (e.gmail or "").strip().lower()
        if g:
            sid_of_gmail.setdefault(g, e.student_id)
    for x in chuyen_ok:  # người cũ gia hạn bằng Gmail cũ (sheet còn ghi Gmail cũ ở khoá đã chuyển) ⇒ về đúng người cũ
        g, sid = ((x.cu or {}).get("gmail") or "").strip().lower(), (x.cu or {}).get("sid")
        if g and sid and db.get(M.Student, sid):
            sid_of_gmail.setdefault(g, sid)
            for code, e in enr.items():
                if e.id == x.enrollment_id and code in group:
                    sid_of_group.setdefault(group[code], sid)
    for rec in recs:
        code = rec["code"]
        if code in enr:
            continue
        if code in deleted_on_web:
            kq["bo_qua_ma_da_xoa_tren_web"] += 1
            continue
        root = group[code]
        sid = sid_of_group.get(root) or (sid_of_gmail.get(rec["key"]) if not rec["key"].startswith("#") else None)
        if sid is None:
            s = M.Student(created_at=now)
            db.add(s)
            db.flush()
            sid = s.id
            kq["hoc_vien_them"] += 1
        sid_of_group[root] = sid
        e = M.Enrollment(code=code, student_id=sid, phone="", **rec["f"], created_via="sheet", created_by="sheet", created_at=now, updated_at=now)
        db.add(e)
        db.flush()
        enr[code] = e
        for s_, e_ in rec["res"]:
            db.add(M.Reservation(enrollment_id=e.id, start_on=s_, end_on=e_, status="approved", locked_on=s_, source="sheet"))
        for kind, n, why in rec["extra"]:
            db.add(M.ExtraDay(enrollment_id=e.id, kind=kind, days=n, reason=why, added_on=None, source="sheet"))
        for key, day in rec["rem"]:
            db.add(M.Reminder(enrollment_id=e.id, task_key=key, done_on=day, source="sheet", marked_by="sheet"))
        kq["ho_so_them"] += 1
    db.flush()

    # ---- mã sheet đã bỏ
    gone = [enr[c] for c in sorted(sheet_codes - set(new_by_code))]
    if gone:
        touched = _codes_touched_on_web(db)
        audited = set(db.scalars(select(AuditLog.enrollment_code).where(AuditLog.enrollment_code.in_([e.code for e in gone]),
                                                                             ~AuditLog.actor.startswith("Máy"))))  # 14/12: máy điền xưng hô, không phải người sửa
        held = {h.split("@")[1] for h in db.scalars(select(M.VideoHold.task_key)) if h.count("@") >= 2}
        drop = [e for e in gone if e.id not in touched and e.code not in audited and e.base_code not in held]
        kq["giu_ma_sheet_bo_vi_co_sua_web"] = len(gone) - len(drop)
        if len(drop) > XOA_TOI_DA:
            raise LoiNap(f"bản sheet mới bỏ {len(drop)} mã (giới hạn {XOA_TOI_DA})")
        ids = [e.id for e in drop]
        if ids:
            sids = {e.student_id for e in drop}
            db.execute(delete(M.Reminder).where(M.Reminder.enrollment_id.in_(ids)))
            db.execute(delete(M.Reservation).where(M.Reservation.enrollment_id.in_(ids)))
            db.execute(delete(M.ReservationRejection).where(M.ReservationRejection.enrollment_id.in_(ids)))
            db.execute(delete(M.ActivationReopen).where(M.ActivationReopen.enrollment_id.in_(ids)))
            db.execute(delete(M.ExtraDay).where(M.ExtraDay.enrollment_id.in_(ids)))
            db.execute(update(M.Enrollment).where(M.Enrollment.previous_enrollment_id.in_(ids)).values(previous_enrollment_id=None))
            db.execute(delete(M.Enrollment).where(M.Enrollment.id.in_(ids)))
            db.flush()
            still = set(db.scalars(select(M.Enrollment.student_id).where(M.Enrollment.student_id.in_(sids))))
            if sids - still:
                db.execute(delete(M.Student).where(M.Student.id.in_(sids - still)))
            for e in drop:
                enr.pop(e.code, None)
            kq["ho_so_xoa"] = len(ids)

    # ---- bản sheet lần trước = bản vừa nạp
    db.execute(delete(M.SheetBaseline))
    rows = [{"code": r["code"], "data": {**baseline_of(r), **({"xw": xw_of[r["code"]]} if r["code"] in xw_of else {})}} for r in recs if r["code"] in enr]
    for i in range(0, len(rows), 5000):
        db.execute(M.SheetBaseline.__table__.insert(), rows[i : i + 5000])

    # ---- dữ liệu máy quét: thay hết
    for model, rows in du_lieu_ngoai(D, S, set(enr)):
        db.execute(delete(model))
        for i in range(0, len(rows), 5000):
            db.execute(model.__table__.insert(), rows[i : i + 5000])

    for k, v in snapshots(D, S, nguon, now).items():
        s = db.get(M.DataSnapshot, k)
        if s is None:
            db.add(M.DataSnapshot(key=k, value=v))
        else:
            s.value = v
    bump_rev(db)
    db.flush()
    kq["ma_khoa"] = db.scalar(select(func.count()).select_from(M.Enrollment))
    kq["hoc_vien"] = db.scalar(select(func.count()).select_from(M.Student))
    return dict(kq)
