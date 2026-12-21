"""Dựng dữ liệu cho từng màn hình (chỉ đọc)."""
from __future__ import annotations

import datetime as dt

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import models as M
from . import dong_hanh, tag_bao_luu, tro_ly
from .engine import ACTIVE, STATUS_ORDER, Enr, World
from .rules import COURSES, PACKAGES, REG_LABEL, RES_MAX, RES_MIN, activation_deadline, d2n, fmt, fmt_s, iso, n2d, month_start, norm_phone


def res_state(r, T: int) -> tuple[str, str]:
    if r.pending:
        return ("Chờ quản lý duyệt", "warn")
    if r.e == T:
        return ("Kết thúc hôm nay", "bad")
    if r.s > T:
        return ("Đã hẹn", "bl")
    if r.s <= T < r.e:
        return ("Đang bảo lưu", "bl")
    return ("Đã kết thúc", "mute")


def remind_name(h: Enr, key: str) -> str:
    if key == "hoc":
        return "CSKH nhắc học"
    if key.startswith("l1"):
        return "CSKH nhắc hết hạn lần 1"
    if key.startswith("l2"):
        return "CSKH nhắc hết hạn lần 2"
    if key.startswith("kh"):
        return "CSKH nhắc kích hoạt"
    if key.startswith("bl:"):
        rs = h.res_sorted()
        i = next((i for i, r in enumerate(rs) if f"bl:{r.id}" == key), None)
        return "CSKH nhắc hết bảo lưu" + (f" đợt {i + 1}" if i is not None else "")
    return key


def bonus_rows(h: Enr) -> list[dict]:
    g = h.pkg
    fp = h.bonus if h.bonus is not None else g["bonus"]
    ds = []
    if fp:
        ds.append({"kind": "Ưu đãi cố định", "note": f"gói {h.goi}", "days": fp})
    for x in h.extras:
        why = (x.reason or "").strip()
        ds.append({"id": x.id, "kind": x.kind, "note": why if why and why.lower() != x.kind.lower() else "", "days": x.days,
                   "web": x.source == "web", "batch": x.batch_id, "by": x.added_by, "on": iso(x.added_on)})
    if h.ngay_tam_dung():  # 19/12: khoảng trống tạm dừng – nợ học phí (không phải bảo lưu, không trừ 90 ngày)
        ds.append({"kind": "Tạm dừng – nợ học phí", "note": "hạn lùi đúng số ngày dừng", "days": h.ngay_tam_dung()})
    if g["res"] and h.tla():
        ds.append({"kind": "Bảo lưu", "note": f"{sum(1 for r in h.res if not r.pending)} đợt, xem bảng dưới", "days": h.tla()})
    return ds


def _chuyen_di(db: Session, w: World, sid: int, T: int) -> list[dict]:
    """Khoá người này đã chuyển cho người khác (B, C): người cũ vẫn xem lại được (đề xuất mục 6)."""
    from .chuyen import HoSoChuyen, TEN

    out = []
    for x in db.scalars(select(HoSoChuyen).where(HoSoChuyen.tt == "ok", HoSoChuyen.loai.in_(["B", "C"])).order_by(HoSoChuyen.id)):
        if (x.cu or {}).get("sid") != sid:
            continue
        h = w.E.get(x.enrollment_id)
        out.append({"id": x.id, "loai": x.loai, "ten": TEN[x.loai], "code": h.code if h else "", "ngay": x.hieu_luc_at.date().isoformat(),
                    "fbMoi": x.moi.get("fb"), "sidMoi": x.sid_moi, "tienDo": (x.cu or {}).get("tienDo"), "cu": x.cu, "ly": x.ly})
    return out


# Khoá việc video của CSKH (views.task_board): "<loại>@<mã khoá>@<ngày>". Loại gỡ ⇒ "Giữ lại" = vẫn bật; loại cấp ⇒ "Không cấp" = vẫn tắt.
VIEC_GO = {"het": "hết hạn", "td": "tạm dừng – nợ học phí", "bl": "bắt đầu bảo lưu"}
VIEC_CAP = {"hbl": "hết bảo lưu", "mtd": "mở lại sau tạm dừng – nợ học phí", "gh": "khoá gia hạn bắt đầu", "bd": "bắt đầu học"}


def _loai_viec(k: str) -> tuple[bool, str] | None:
    for ten, bang, bat in (("hbl", VIEC_CAP, False), ("mtd", VIEC_CAP, False), ("het", VIEC_GO, True), ("td", VIEC_GO, True),
                           ("bl", VIEC_GO, True), ("gh", VIEC_CAP, False), ("bd", VIEC_CAP, False)):
        if k.startswith(ten):
            return bat, bang[ten]
    return None


def mot_nam_sau(n: int) -> int:
    """Cùng ngày năm sau (29/02 ⇒ 28/02)."""
    d = n2d(n)
    try:
        return d2n(d.replace(year=d.year + 1))
    except ValueError:
        return d2n(d.replace(year=d.year + 1, day=28))


def lich_su_video(db: Session, w: World, sid: int, T: int) -> list[dict]:
    """BÍ THƯ 19/12 (việc tồn của thầy: "LỊCH SỬ ADD/KICK QUYỀN XEM VIDEOS (trong hồ sơ)"). Lịch theo hồ sơ, chưa phải nhật ký
    cấp/gỡ thật (chưa đụng Drive). Các mốc máy tính từ hồ sơ (video_events) + các lần CSKH bấm Giữ lại / Không cấp (video_holds).
    Chỉ tới hôm nay, mới nhất trước. Nền tảng video riêng sau này ghi thật vào cùng chỗ."""
    ds = w.person(sid)
    tam = {r.id: r for r in db.scalars(select(M.TamDungNo).where(M.TamDungNo.enrollment_id.in_([h.id for h in ds])))} if ds else {}
    # Thầy 19/12 (nền tảng video): "1 account hết hạn ko gia hạn, thì sẽ để ở trạng thái khoá mõm standby như vậy trong vòng 1 năm.
    # Hết 1 năm tài khoản đó tự bị delete, muốn thì phải tạo acc mới". Bảo lưu: khoá, không xoá. Gia hạn trong 1 năm: mở lại tài khoản cũ.
    out = []
    nguoi_tao = dict(db.execute(select(M.Enrollment.code, M.Enrollment.created_by).where(M.Enrollment.id.in_([h.id for h in ds]))).all()) if ds else {}
    nam_nay = n2d(T).year
    ev = w.video_events(sid)
    for x in ev:
        if x["d"] > T:
            continue
        ai = "Tự động" if x["by"] == "Máy" else x["by"]
        if x.get("tam") and (r := tam.get(x["tam"][0])):
            ai = (r.tam_by if x["tam"][1] == "tam" else r.mo_by) or ai
        if x["why"].startswith("Chốt khoá ") and nguoi_tao.get(x["why"][10:]):  # Uỷ ban ĐẸP 20/12: ghi đúng người tạo hồ sơ (sheet thì vẫn "Sales")
            ai = nguoi_tao[x["why"][10:]]
        ly = f"{x['why']}: khoá, giữ tài khoản tới {fmt(mot_nam_sau(x['d']))}" if x.get("het") else x["why"]
        if x.get("tam") and n2d(x["d"]).year != nam_nay:  # cách viết chung: khác năm ghi đủ năm
            ly = ly.replace(f"từ {fmt_s(x['d'])}", f"từ {fmt(x['d'])}", 1)
        out.append({"ngay": iso(x["d"]), "bat": x["give"], "lyDo": ly, "ai": ai, "cskh": False, "duKien": False})
    # Tự xoá: mốc cuối cùng (kể cả sau hôm nay) là hết hạn, và không còn khoá nào đăng ký chờ kích hoạt (gia hạn chưa học vẫn là gia hạn)
    cho = any(h.sd is None and not h.het_han_kh(T) for h in ds)
    if ev and ev[-1].get("het") and ev[-1]["d"] <= T and not cho:
        xoa = mot_nam_sau(ev[-1]["d"])
        out.append({"ngay": iso(xoa), "bat": False, "ai": "Tự động", "cskh": False, "duKien": xoa > T,
                    "lyDo": "Tự xoá tài khoản xem video (1 năm sau hết hạn, nếu không gia hạn)" if xoa > T
                    else "Tự xoá tài khoản xem video (đủ 1 năm sau hết hạn, không gia hạn)"})
    codes = {h.code for h in ds}
    for r in db.scalars(select(M.VideoHold)):
        p = r.task_key.split("@")
        if len(p) != 3 or p[1] not in codes or not (lv := _loai_viec(p[0])):
            continue
        bat, viec = lv
        out.append({"ngay": p[2], "bat": bat, "lyDo": f"{'Giữ lại, không gỡ' if bat else 'Không cấp'} khi {viec} ({p[1]})", "ai": r.marked_by, "cskh": True, "duKien": False})
    # Mới nhất trước; cùng ngày thì đảo đúng thứ tự xảy ra (mốc máy theo video_events, rồi tới CSKH bấm)
    thu_tu = {id(x): i for i, x in enumerate(out)}
    out.sort(key=lambda x: (x["ngay"], x["cskh"], thu_tu[id(x)]), reverse=True)
    return out


def person_detail(db: Session, w: World, sid: int, T: int, me_label: str, me_role: str = "") -> dict | None:
    ds = w.person(sid)
    if not ds:
        di = _chuyen_di(db, w, sid, T)
        if not di:
            return None
        cu = di[-1]["cu"] or {}
        return {"daChuyenHet": True, "chuyenDi": di,
                "student": {"id": sid, "fb": cu.get("fb") or "", "fullName": cu.get("ten") or "", "gmail": cu.get("gmail") or "", "salutation": cu.get("xung")}}
    cur = w.current_of(sid, T)
    ids = [h.id for h in ds]
    codes = [h.code for h in ds]
    renew = w.renewals(T)

    reqs = {i: [] for i in ids}
    for r in db.scalars(select(M.ExtraDayRequest).where(M.ExtraDayRequest.enrollment_id.in_(ids), M.ExtraDayRequest.status.in_(["pending", "rejected"]))):
        reqs[r.enrollment_id].append({
            "id": r.id, "kind": r.kind, "days": r.days, "reason": r.reason, "by": r.requested_by, "on": iso(d2n(r.requested_on)),
            "edited": iso(d2n(r.edited_on)), "status": r.status, "rejectReason": r.reject_reason, "mine": r.requested_by == me_label,
        })
    notes = []
    for n in db.scalars(select(M.Note).where(M.Note.enrollment_id.in_(ids)).order_by(M.Note.created_at.desc())):
        moc = w.chuyen_nguoi.get(n.enrollment_id)  # 19/12 Chuyển hồ sơ: ghi chú giữ, ghi rõ phần trước ngày chuyển
        notes.append({"on": n.day.isoformat(), "author": n.author + (" · trước ngày chuyển" if moc is not None and d2n(n.day) < moc else ""),
                      "code": w.E[n.enrollment_id].code, "body": n.body, "source": "web"})
    for h in ds:
        if h.sheet_name_note:
            notes.append({"on": None, "author": "Sheet cũ · ô tên FB", "code": h.code, "body": h.sheet_name_note, "source": "sheet"})
        if h.sheet_note:
            notes.append({"on": None, "author": "Sheet cũ", "code": h.code, "body": h.sheet_note, "source": "sheet"})
        if h.sheet_res_note:
            notes.append({"on": None, "author": "Sheet cũ · ghi chú bảo lưu", "code": h.code, "body": h.sheet_res_note, "source": "sheet"})
    gch = [{"on": g.day.isoformat(), "by": g.changed_by, "code": w.E[g.enrollment_id].code, "old": g.old_gmail, "new": g.new_gmail, "reason": g.reason}
           for g in db.scalars(select(M.GmailChange).where(M.GmailChange.enrollment_id.in_(ids)).order_by(M.GmailChange.id.desc()))]
    audit = list(db.scalars(select(M.AuditLog).where(M.AuditLog.enrollment_code.in_(codes)).order_by(M.AuditLog.id.desc())))
    # 19/12 SCT mục 10: trả nốt chỉ Sales và Quản lý xem; tạm dừng ai cũng thấy (trạng thái khoá), chỉ Quản lý bấm
    tn = {t.enrollment_id: t for t in db.scalars(select(M.TraNot).where(M.TraNot.enrollment_id.in_(ids)))} if me_role in ("sales", "ql") else {}
    tdr = {r.id: r for r in db.scalars(select(M.TamDungNo).where(M.TamDungNo.enrollment_id.in_(ids)))}

    # dòng thời gian
    ev = []
    for h in ds:
        ev.append({"d": h.rd, "text": f"{'Gia hạn' if h.renewal else 'Đăng ký'} gói {h.goi} ({h.code})"})
        if h.sd is not None:
            ev.append({"d": h.sd, "text": "Bắt đầu học " + h.code})
        for i, b in enumerate(h.res_sorted()):
            ev.append({"d": b.s, "d2": b.e, "range": True, "text": f"Bảo lưu đợt {i + 1} · {b.days} ngày", "code": h.code, "pending": b.pending})
        for _, s, e2 in h.tam:  # 19/12 SCT mục 10: "Tạm dừng – nợ học phí từ dd/mm/yyyy tới dd/mm/yyyy (N ngày)"
            ev.append({"d": s, "d2": e2 if e2 is not None else T + 1, "range": True, "code": h.code, "tam": True, "dangDung": e2 is None,
                       "text": f"Tạm dừng – nợ học phí từ {fmt(s)} tới {fmt(e2)} ({e2 - s} ngày)" if e2 is not None
                       else f"Tạm dừng – nợ học phí từ {fmt(s)}, đang dừng"})
        for k, (d, src, by) in h.rem.items():
            if d is not None and d >= 0:
                ev.append({"d": d, "text": remind_name(h, k) + (f" · {by}" if by and src == "manual" else "")})
        e = h.end()
        if e is not None:
            kq = renew[h.id][0]
            ev.append({"d": e, "text": f"Hết hạn {h.code}" + (f" · {kq.lower()}" if kq else "")})
    for a in audit:
        ev.append({"d": d2n(a.day), "text": f"{a.actor} {a.detail}", "actor": a.actor})
    for x in _chuyen_di(db, w, sid, T):  # khoá đã chuyển đi: audit nằm theo mã khoá, người cũ không còn mã đó
        td = x["tienDo"]
        ev.append({"d": d2n(dt.date.fromisoformat(x["ngay"])), "text": f"Khoá {x['code']} đã chuyển sang {x['fbMoi']} ({x['ten'].lower()})"
                   + (f" · tiến độ tới lúc chuyển: {td['ten']}" if td else "")})
    ev.sort(key=lambda x: -x["d"])
    for x in ev:
        x["future"] = x["d"] > T
        x["ongoing"] = bool(x.get("range")) and x["d"] <= T < x["d2"]
        x["day"], x["day2"] = iso(x["d"]), None if x.get("dangDung") else iso(x.get("d2"))  # đang tạm dừng: chưa có ngày mở lại

    # tiến độ học
    progress = progress_for(db, w, ds, T)

    from .chuyen import VUA_CHUYEN, cua_khoa
    from .chuyen import dong_json as dong_chuyen

    chuyen_cua = cua_khoa(db, ids)
    enr = []
    for h in reversed(ds):
        e = h.end()
        rs = h.res_sorted()
        rows = bonus_rows(h)
        kq, ly = renew[h.id]
        enr.append({
            **w.summary(h, T), "course": h.course, "studyPath": h.study_path, "regType": h.reg_type, "regLabel": REG_LABEL[h.reg_type],
            "fullName": h.full_name, "gmail": h.gmail, "phone": h.phone,
            "phonesSales": [x for x in (norm_phone(y) for y in w.sales_phones.get(h.gmail.strip().lower(), [])) if x],
            "phonesPancake": [x for x in (norm_phone(y) for y in h.pk_phones) if x],
            "rd": iso(h.rd), "sd": iso(h.sd), "end": iso(e), "legacyBook": h.legacy_book, "merged": h.merged, "current": h.id == cur.id,
            "pkgDays": h.pkg["days"], "allowRes": h.pkg["res"], "bonusRows": rows, "extraTotal": sum(r["days"] for r in rows),
            "requests": reqs[h.id], "deletion": {**h.deletion, "on": iso(h.deletion["on"])} if h.deletion else None,
            "reservations": [{"id": b.id, "index": i + 1, "s": iso(b.s), "e": iso(b.e), "days": b.days, "pending": b.pending,
                              "state": res_state(b, T)[0], "tone": res_state(b, T)[1], "edited": b.edited, "reason": b.reason,
                              "by": b.requested_by, "tagOff": tag_bao_luu.thao_luc(f"{h.code}|{tro_ly.old_key(h, f'bl:{b.id}')}")}
                             for i, b in enumerate(rs)],
            "resUsed": h.tla(), "resMax": RES_MAX, "renewal": {"result": kq, "why": ly}, "createdVia": h.via,
            # 18/12: hạn kích hoạt, hết hạn kích hoạt (Quản lý mở lại được), dấu đã mở lại
            "activateBy": iso(h.han_kh), "activationExpired": h.het_han_kh(T),
            "reopened": {"on": iso(h.mo_lai["ngay"]), "by": h.mo_lai["ai"], "reason": h.mo_lai["lyDo"]} if h.mo_lai else None,
            "traNot": tn[h.id].json() if h.id in tn else None,
            "tamDung": [{"id": i, "tu": iso(s), "den": iso(e2), "days": None if e2 is None else e2 - s, "lyDo": tdr[i].ly_do,
                         "tamBy": tdr[i].tam_by, "tamAt": tdr[i].tam_at.isoformat(timespec="seconds"), "moBy": tdr[i].mo_by,
                         "moAt": tdr[i].mo_at.isoformat(timespec="seconds") if tdr[i].mo_at else None} for i, s, e2 in h.tam if i in tdr],
            "dangTamDung": h.on_tam(T),
            # 19/12 Chuyển hồ sơ: các lần chuyển của khoá (cả yêu cầu đang chờ), "vừa chuyển người học" 14 ngày đầu
            "chuyen": [dong_chuyen(x, w, T) for x in chuyen_cua[h.id]],
            "vuaChuyen": iso(w.chuyen_nguoi[h.id]) if h.id in w.chuyen_nguoi and T - w.chuyen_nguoi[h.id] < VUA_CHUYEN else None,
        })
    pk_src = next((x for x in reversed(ds) if x.pk and x.pk[3]), ds[-1])
    phones = []
    for h in reversed(ds):
        for p in w.phones(h):
            if p not in phones:
                phones.append(p)
    e = cur.end()
    return {
        "student": {
            "id": sid, "fb": cur.fb, "fullName": cur.full_name, "gmail": cur.gmail, "salutation": w.salutation.get(sid),
            "status": cur.status(T)[0], "tone": cur.status(T)[1], "video": w.video_state(sid, T), "phones": phones,
            "phoneFromSales": any(w.sales_phones.get(h.gmail.strip().lower()) for h in ds), "phoneFromPancake": any(h.pk_phones for h in ds),
            "pancake": w.pk_info(pk_src),
        },
        "currentId": cur.id,
        "cards": {"goi": cur.goi, "course": cur.course, "code": cur.code, "end": iso(e),
                  "remaining": e - T if e is not None and e >= T and cur.sd <= T else None,
                  "sd": iso(cur.sd), "regCount": len(ds), "firstReg": iso(ds[0].rd)},
        "enrollments": enr, "timeline": ev, "lichVideo": lich_su_video(db, w, sid, T), "notes": notes, "gmailChanges": gch, "progress": progress,
        # 12/12: được lên Khoá Đồng Hành từ 01/01/2027 (huy hiệu + dòng "★ Lên Khoá Đồng Hành…")
        "dongHanh": [{"code": h.code, "notActivated": h.sd is None} for h in dong_hanh.khoa_dh(ds)],
    }


def progress_for(db: Session, w: World, ds: list[Enr], T: int) -> list[dict]:
    snap = w.snap.get("td") or {}
    lessons = {x.no: x for x in db.scalars(select(M.CurriculumLesson))}
    items = {x.code: x for x in db.scalars(select(M.CurriculumItem))}
    codes = {h.code for h in ds} | {h.base for h in ds}
    evs: dict[str, list] = {}
    for p in db.scalars(select(M.ProgressEvent).where(M.ProgressEvent.enrollment_code.in_(codes))):
        evs.setdefault(p.enrollment_code, []).append(p)
    out = []
    for h in reversed(ds):
        is_nlcb = "NLCB" in (h.course or "")
        box = {"code": h.code, "range": f"{fmt(h.sd)} → {fmt(h.end())}" if h.sd is not None else "chưa kích hoạt", "phieu": w.phieu(h, T),
               "curriculum": snap.get("tenBan") or "NLCB tái bản lần 7" if is_nlcb else None, "items": [], "current": None, "note": ""}
        if not is_nlcb:
            if h.sd is not None:
                box["note"] = (f"Sổ {h.legacy_book} không ghi khoá học" if h.legacy_book else "Chưa ghi khoá học") if not h.course else f"Chưa có danh mục bài cho khoá {h.course}"
            out.append(box)
            continue
        if h.sd is None:
            out.append(box)
            continue
        raw = evs.get(h.base) or evs.get(h.code)
        if raw is None:
            box["note"] = (f"Đang quét Pancake ({snap.get('daQuet')}/{snap.get('tong')} hội thoại), chưa tới mã này."
                           if snap.get("tong") and snap.get("daQuet", 0) < snap.get("tong", 0) else "Chưa nối được hội thoại Pancake của mã này.")
            out.append(box)
            continue
        a, b = iso(h.sd), iso(min(h.end(), T))
        if h.id in w.chuyen_nguoi:  # 19/12 Chuyển hồ sơ (điểm 6): người học mới tính tiến độ từ ngày chuyển
            a = max(a, iso(w.chuyen_nguoi[h.id]))
            box["note"] = f"Khoá chuyển người học ngày {fmt(w.chuyen_nguoi[h.id])}: tiến độ tính từ ngày đó."
        lst = []
        for p in raw:
            f1 = p.first_on.isoformat()
            if not (a <= f1 <= b):
                continue
            kind, v = p.ref[0], p.ref[2:]
            if kind == "b":
                x = lessons.get(v)
                loc = " · ".join(t for t in [f"Grade {x.grade}" if x and x.grade else "", f"Chương {x.chapter}" if x and x.chapter else ""] if t)
                lst.append({"from": f1, "to": p.last_on.isoformat(), "n": p.days, "lesson": True, "name": f"Bài học {v}: {x.name if x else ''}", "loc": loc})
            else:
                ms = [items[m] for m in v.split(",") if m in items]
                if not ms:
                    continue
                if kind == "n":
                    import re

                    pages = [m.group(0) for m in (re.search(r"Tr\.[\d–]+", it.location) for it in ms) if m]
                    loc = "chưa rõ trang (" + ", ".join(pages) + ")"
                else:
                    loc = ms[0].location
                lst.append({"from": f1, "to": p.last_on.isoformat(), "n": p.days, "lesson": False, "name": ms[0].name, "loc": loc})
        lst.sort(key=lambda x: (x["from"], 0 if x["lesson"] else 1), reverse=True)
        box["items"] = lst
        nonles = [x for x in lst if not x["lesson"]]
        box["current"] = max(nonles, key=lambda x: x["from"]) if nonles else None
        box["updated"] = (snap.get("luc") or "")[:10]
        box["unapproved"] = bool(snap.get("chuaDuyet"))
        if not lst:  # Uỷ ban ĐẸP 20/12: khoá vừa chuyển người học thì giữ dòng "tiến độ tính từ ngày đó", nối thêm
            box["note"] = ((box.get("note") or "") + " Chưa thấy bài nào trong tin GV của khoảng học này.").strip()
        out.append(box)
    return out


def people_list(w: World, T: int, f: dict) -> dict:
    from .rules import digits_query, fold, vi_key

    allp = w.people(T)
    counts = {}
    for p in allp:
        counts[p["tt"]] = counts.get(p["tt"], 0) + 1
    rn = w.renewals(T)
    yes = sum(1 for v in rn.values() if v[0] == "Đã gia hạn")
    no = sum(1 for v in rn.values() if v[0] == "Không gia hạn")
    q = fold(f.get("q") or "").strip()
    qs = digits_query(f.get("q") or "")
    st, goi, course = f.get("status") or "all", f.get("goi") or "all", f.get("course") or "all"
    # 12/12: nút lọc "★ Đồng Hành" (goi = "dh")
    dh_ma = dong_hanh.ma_duoc_len()
    dh = {p["sid"] for p in allp if dong_hanh.khoa_dh(p["ds"], dh_ma)} if dh_ma else set()
    ds = [p for p in allp if (st == "all" or p["tt"] == st) and (goi == "all" or (p["sid"] in dh if goi == "dh" else p["cur"].goi == goi))
          and (course == "all" or p["cur"].course == course) and (not q or any(w.match(h, q, qs) for h in p["ds"]))]
    sort = f.get("sort") or "het"

    def k_end(p):
        return 3e9 if p["e"] is None else (p["e"] if p["e"] >= T else 2e9 - p["e"])

    if sort == "ten":
        ds.sort(key=lambda p: vi_key(p["fb"]))
    elif sort == "moi":
        ds.sort(key=lambda p: -p["newest"])
    else:
        ds.sort(key=k_end)
    off, lim = int(f.get("offset") or 0), int(f.get("limit") or 40)
    rows = []
    for p in ds[off: off + lim]:
        c = p["cur"]
        rows.append({
            "studentId": p["sid"], "fb": p["fb"], "gmail": c.gmail, "goi": c.goi, "course": c.course, "status": p["tt"], "tone": c.status(T)[1],
            "end": iso(p["e"]), "remaining": p["e"] - T if p["e"] is not None and p["e"] >= T and c.sd <= T else None,
            "res": f"{c.tla()}/{RES_MAX}" if c.pkg["res"] and c.sd is not None else None, "regCount": len(p["ds"]), "code": c.code,
            "pancake": w.pk_info(c), "dh": p["sid"] in dh,
        })
    used = {h.course for h in w.E.values() if h.course and h.course != "—"}
    courses = [c for c in COURSES if c in used] + sorted(used - set(COURSES))  # như bản gốc: khoá chuẩn trước
    return {"total": len(allp), "matched": len(ds), "rows": rows, "counts": [{"status": s, "n": counts.get(s, 0)} for s in STATUS_ORDER if counts.get(s)],
            "renewalRate": {"yes": yes, "no": no, "pct": round(yes * 100 / (yes + no)) if yes + no else 0}, "courses": courses,
            "packages": list(PACKAGES), "dhCount": len(dh)}


def task_board(w: World, T: int, holds: set[str]) -> dict:
    tl = w.task_list(T)
    today, overdue = tl["today"], tl["overdue"]

    def grp(k):
        return [v for v in today if v["group"] == k]

    l1 = [v for v in grp("khoa") if v["key"].startswith("l1")]
    l2 = [v for v in grp("khoa") if v["key"].startswith("l2")]
    vt = w.video_today(T)

    def vrow(r, kind):
        key = f"{r['k']}@{r['e'].code}@{iso(T)}"
        return {"key": key, "why": r["why"], "gmail": r["e"].gmail.strip(), "held": key in holds, "kind": kind, "enrollment": w.summary(r["e"], T)}

    video = {"go": [vrow(r, "go") for r in vt["go"]], "give": [vrow(r, "give") for r in vt["give"]],
             "keep": [{"why": r["why"], "enrollment": w.summary(r["e"], T)} for r in vt["keep"]]}

    # Đang chờ kích hoạt (đếm ngược 6 tháng)
    # 12/12: đăng ký khi khoá cũ chưa hết ⇒ hạn tính từ ngày hết hạn khoá cũ ("fromOld")
    kh = sorted(((h, *w.activation(h)) for h in w.E.values() if h.sd is None and h.rd is not None), key=lambda x: (x[1], x[0].rd))
    kh_rows = [{"enrollment": w.summary(h, T), "deadline": iso(hk), "left": hk - T, "remindOn": iso(month_start(hk)), "rd": iso(h.rd),
                "fromOld": iso(tu) if tu is not None and tu > h.rd else None, "reopened": h.mo_lai is not None, "expired": h.het_han_kh(T)}
               for h, hk, tu in kh]
    # Đếm ngược 7 ngày hết hạn
    hh = []
    for h in w.E.values():
        e = h.end()
        if e is not None and h.sd <= T and not h.on_res(T) and 1 <= e - T <= 7:
            key = f"l1@{iso(e)}"
            v = w.task_view(h, {"key": key, "group": "khoa", "text": ""}, e - 7, T, False)
            hh.append({"enrollment": w.summary(h, T), "end": iso(e), "left": e - T, "remindedL1": v["done"],
                       "renewed": w.renewals(T)[h.id][0] == "Đã gia hạn"})
    hh.sort(key=lambda x: x["end"])
    # Quản lý kiểm (tuKhaiHop bản gốc): việc CSKH tự đánh dấu mà máy chưa thấy tin trên Pancake
    L = tro_ly.live()
    by_code = {h.code: h for h in w.E.values()}
    self_marked = []
    for tid, x in (L["nt"] or {}).items():
        code, _, k = tid.partition("|")
        h = by_code.get(code)
        xn = (L["xn"] or {}).get(tid) or {}
        if h is None or x.get("tl") or xn.get("tt") == "xanh":
            continue
        self_marked.append({"enrollment": w.summary(h, T), "key": k, "by": x.get("ai") or "", "at": x.get("luc")})
    self_marked.sort(key=lambda r: -(r["at"] or 0))
    lights = None
    if w.has_signals:
        lights = {"read": iso(w.den_read), "from": iso(w.den_from), "to": iso(w.den_to)}
    return {
        "today": iso(T), "overdue": overdue, "groups": {"kh": grp("kh"), "hoc": grp("hoc"), "l1": l1, "l2": l2, "bl": grp("bl")},
        # 18/12: hết hạn kích hoạt (Quản lý chưa mở lại) tách riêng; đã mở lại thì về danh sách chờ như thường
        "video": video, "activationCountdown": [r for r in kh_rows if not r["expired"]],
        "activationOverdue": [r for r in kh_rows if r["expired"]], "expiryCountdown": hh, "lights": lights,
        "selfMarked": self_marked,
    }


def overview(w: World, T: int) -> dict:
    G = list(PACKAGES)

    def cnt(lst):
        return {g: sum(1 for h in lst if h.goi == g) for g in G}

    def pack(lst, ten=True):  # bản gốc bấm dòng là hiện đủ tên, không cắt
        return {"counts": cnt(lst), "total": len(lst), "people": [w.summary(h, T) for h in lst] if ten else []}

    E = list(w.E.values())
    new = [h for h in E if h.rd == T and not h.renewal]
    ren = [h for h in E if h.rd == T and h.renewal]
    start = [h for h in E if h.sd == T]
    exp = [h for h in E if h.end() == T]
    ms = month_start(T)
    month = [h for h in E if ms <= h.rd <= T]
    week = []
    for k in range(1, 8):
        lst = [h for h in E if h.sd is not None and h.sd <= T and h.end() == T + k]
        week.append({"day": iso(T + k), **pack(lst)})
    by_status: dict[str, list] = {}
    for h in E:
        by_status.setdefault(h.status(T)[0], []).append(h)
    return {
        "today": {"new": pack(new), "renew": pack(ren), "start": pack(start), "expire": pack(exp)},
        "week": week,
        "month": {"new": cnt([h for h in month if not h.renewal]), "renew": cnt([h for h in month if h.renewal])},
        "status": [{"status": s, **pack(by_status.get(s, []), s != "Đã hết hạn")} for s in STATUS_ORDER],  # "Đã hết hạn" không mở danh sách
        "all": cnt(E), "packages": G,
    }


def gui_bai_khi_bao_luu(w: World, T: int) -> list[dict]:
    """12/12 (gbDanhSach bản gốc): học viên đang trong kỳ bảo lưu mà đã gửi bài. Chỉ đọc.

    Từ ngày bắt đầu tới ngày gửi bài chưa đủ RES_MIN ngày ⇒ hỏi huỷ kỳ; đủ rồi ⇒ đề nghị kết thúc hôm nay.
    Gửi bài đúng ngày hết bảo lưu thì không vào đây (phía CSKH tính việc đã xong)."""
    bai = (w.snap.get("dx") or {}).get("bai") or {}
    dang = [(h, b) for h in w.E.values() for b in h.res if not b.pending and b.s <= T < b.e]
    if not bai or not dang:
        return []
    gan: dict[int, tuple[int, str]] = {}  # đợt → (ngày gửi bài, hội thoại); nhiều hội thoại thì lấy lần gửi gần nhất
    for k, ms in bai.items():
        conv = k.split("|", 1)[-1]
        mas = w.conv_codes.get(conv)
        if not mas:
            continue
        d = int((ms + 7 * 3_600_000) // 86_400_000)  # ngày theo giờ Việt Nam
        for h, b in dang:
            if (h.code in mas or h.base in mas) and b.s <= d < b.e and (b.id not in gan or d > gan[b.id][0]):
                gan[b.id] = (d, conv)
    out = []
    for h, b in dang:
        if b.id not in gan:
            continue
        d, conv = gan[b.id]
        out.append({"key": f"{conv}|{b.s}", "resId": b.id, "s": iso(b.s), "e": iso(b.e), "days": b.days, "sent": iso(d), "after": d - b.s,
                    "cancel": d - b.s < RES_MIN, "enrollment": w.summary(h, T)})
    return sorted(out, key=lambda x: x["sent"])


def suggestions(db: Session, w: World, T: int) -> dict | None:
    from .checks import res_block

    snap = w.snap.get("dx")
    rows = list(db.scalars(select(M.ReservationSuggestion)))
    if not snap or not snap.get("luc"):
        return None
    dismissed = {d.conversation_id: d for d in db.scalars(select(M.SuggestionDismissal))}
    out = {"xin": [], "lon": [], "ban": [], "khong": [], "xong": [], "bo": [], "hidden": 0}
    for x in rows:
        hs = sorted((h for h in w.E.values() if h.base in x.codes), key=lambda h: -h.rd)
        if not hs:
            continue
        h = next((h for h in hs if not res_block(h, T)), hs[0])
        top = x.messages[0]
        if any(b.s >= top["d"] - 3 for b in h.res):
            out["hidden"] += 1
            continue
        block = res_block(h, T)
        r = {"conv": x.conversation_id, "page": x.page, "enrollment": w.summary(h, T), "messages": [{**m, "day": iso(m["d"])} for m in x.messages],
             "block": block.split(".")[0] if block else None, "teacherDone": any(m.get("xong") for m in x.messages)}
        if x.conversation_id in dismissed:
            out["bo"].append(r)
        elif r["teacherDone"]:
            out["xong"].append(r)
        elif block:
            out["khong"].append(r)
        else:
            out.setdefault(top["nhom"], []).append(r)
    today_dx = (snap.get("tuNgay") or T) + (snap.get("soNgay") or 3) - 1
    return {"read": snap.get("luc"), "days": snap.get("soNgay"), "today": iso(today_dx), "resMin": RES_MIN, "dangGui": gui_bai_khi_bao_luu(w, T), **out}


def recent(w: World, T: int) -> dict:
    ds = sorted((h for h in w.E.values() if h.rd is not None and h.rd <= T), key=lambda h: (-h.rd, -h.id))[:15]
    return {"todayCount": sum(1 for h in w.E.values() if h.rd == T),
            "rows": [{**w.summary(h, T), "rd": iso(h.rd), "regType": h.reg_type} for h in ds]}


def approvals(db: Session, w: World, T: int) -> dict:
    pend = []
    for h in w.E.values():
        rs = h.res_sorted()
        for i, b in enumerate(rs):
            if b.pending:
                used = h.tla()
                pend.append({"id": b.id, "index": i + 1, "s": iso(b.s), "e": iso(b.e), "days": b.days, "reason": b.reason, "by": b.requested_by,
                             "on": iso(b.requested_on), "used": used, "after": used + b.days, "endOld": iso(h.end()), "endNew": iso(h.end() + b.days),
                             "enrollment": w.summary(h, T)})
    pend.sort(key=lambda x: x["s"])
    over = sorted((h for h in w.E.values() if h.pkg["res"] and h.tla() > RES_MAX), key=lambda h: -h.tla())
    over_rows = [{"enrollment": w.summary(h, T), "used": h.tla(), "count": sum(1 for b in h.res if not b.pending),
                  "note": h.sheet_res_note or "; ".join(b.reason for b in h.res if b.reason and not b.pending)} for h in over]
    reqs = []
    for r in db.scalars(select(M.ExtraDayRequest).where(M.ExtraDayRequest.status == "pending").order_by(M.ExtraDayRequest.requested_on, M.ExtraDayRequest.id)):
        h = w.E.get(r.enrollment_id)
        if h:
            reqs.append({"id": r.id, "kind": r.kind, "days": r.days, "reason": r.reason, "by": r.requested_by, "on": iso(d2n(r.requested_on)),
                         "edited": iso(d2n(r.edited_on)), "endOld": iso(h.end()), "endNew": iso((h.end() or 0) + r.days), "enrollment": w.summary(h, T)})
    dels = []
    for r in db.scalars(select(M.DeletionRequest).where(M.DeletionRequest.status == "pending").order_by(M.DeletionRequest.requested_on)):
        h = w.E.get(r.enrollment_id)
        if not h:
            continue
        warn = []
        if h.via == "sheet":
            warn.append("Có trong sheet Hồ sơ: cần xoá cả dòng trên sheet, nếu không hồ sơ sẽ hiện lại ở lần cập nhật sau.")
        if h.res or h.extras:
            warn.append("Hồ sơ đã có " + ", ".join(t for t in [f"{len(h.res)} đợt bảo lưu" if h.res else "", "cộng ngày" if h.extras else ""] if t) + ".")
        dels.append({"id": r.id, "reason": r.reason, "by": r.requested_by, "on": iso(d2n(r.requested_on)), "regLabel": REG_LABEL[h.reg_type],
                     "range": "Chưa kích hoạt" if h.sd is None else f"{fmt(h.sd)} → {fmt(h.end())}", "warnings": warn, "enrollment": w.summary(h, T)})
    from .chuyen import cho_duyet

    return {"reservations": pend, "over": over_rows, "requests": reqs, "deletions": dels, "chuyen": cho_duyet(db, w, T)}


def tab_counts(w: World, T: int, role: str, db: Session) -> dict:
    out = {}
    tl = w.task_list(T)
    out["viec"] = sum(1 for v in tl["today"] + tl["overdue"] if not v["done"])
    if role == "ql":
        a = approvals(db, w, T)
        out["duyet"] = len(a["reservations"]) + len(a["requests"]) + len(a["deletions"]) + len(a["chuyen"])
    if role in ("gv", "ql"):
        s = suggestions(db, w, T)
        if s:
            out["bl"] = len(s["xin"]) + len(s["lon"]) + len(s["dangGui"])
    return out


__all__ = ["person_detail", "people_list", "task_board", "overview", "suggestions", "recent", "approvals", "tab_counts", "ACTIVE", "fmt_s"]
