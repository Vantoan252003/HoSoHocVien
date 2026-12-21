"""Bộ tính toán nghiệp vụ (chuyển từ phần <script> của bản HTML cũ sang Python).

Toàn bộ hồ sơ được nạp một lần vào bộ nhớ (World), các phép tính đọc từ đó. Mỗi lần ghi, số phiên bản dữ liệu
(data_snapshots.rev) tăng lên, lần đọc sau tự nạp lại. Ngày tính bằng số nguyên (xem rules.py).
"""
from __future__ import annotations

import datetime as dt
import threading
from collections import defaultdict
from dataclasses import dataclass, field
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from . import models as M
from . import kich_hoat, tag_bao_luu, tro_ly
from .rules import (
    PACKAGES,
    REG_LABEL,
    RENEW_NO_AFTER,
    RENEW_RETURN_WINDOW,
    RES_MAX,
    SALES_BEFORE,
    VIDEO_FAR_START,
    activation_deadline,
    code_num,
    d2n,
    fmt,
    fmt_s,
    iso,
    month_start,
    norm_gmail_loose,
    norm_phone,
    num_code,
    package_rule,
)

TAM_DUNG = "Tạm dừng – nợ học phí"  # 19/12 thầy: khách không trả nốt ⇒ khoá dừng ngay; mở lại thì hạn lùi đúng số ngày dừng
ACTIVE = ("Đang học", "Sắp hết hạn", "Hết hạn hôm nay", "Đang bảo lưu", TAM_DUNG)
RUNNING = ("Đang học", "Sắp hết hạn", "Hết hạn hôm nay")
STATUS_ORDER = ["Đang học", "Sắp hết hạn", "Hết hạn hôm nay", "Đang bảo lưu", TAM_DUNG, "Đã hẹn ngày học", "Chưa kích hoạt", "Hết hạn kích hoạt", "Đã hết hạn"]
TASK_NAMES = {"kh": "Nhắc kích hoạt", "hoc": "Nhắc học", "l1": "Nhắc lần 1", "l2": "Nhắc lần 2", "bl": "Hết bảo lưu"}
# 19/12 thầy chốt (câu 15) "Gập trong Còn tồn": việc chưa xong KHÔNG rơi khỏi Còn tồn sau 7 ngày nữa; việc quá 7 ngày gắn "old"
# để trang Việc gom vào nhóm gập "Quá 7 ngày". Mốc: việc từ 12/12/2026 trở đi; việc cũ hơn đã rơi từ trước, không kéo về.
# Cùng luật với MOC_TON, TON_GAN (copilot/server/viec-cskh.mjs).
MOC_TON = d2n(dt.date(2026, 12, 12))
TON_GAN = 7


@dataclass
class Res:
    id: int
    s: int
    e: int
    pending: bool
    reason: str = ""
    requested_by: str | None = None
    requested_on: int | None = None
    locked_on: int | None = None
    edited: bool = False
    source: str = "web"
    approved_by: str | None = None
    approved_on: int | None = None

    @property
    def days(self) -> int:
        return self.e - self.s


@dataclass
class Extra:
    id: int
    kind: str
    days: int
    reason: str
    added_on: int | None
    added_by: str | None
    batch_id: int | None
    source: str


@dataclass
class Enr:
    id: int
    code: str
    base: str
    sid: int
    fb: str
    full_name: str
    gmail: str
    phone: str
    goi: str
    course: str | None
    study_path: str
    reg_type: str
    rd: int
    sd: int | None
    bonus: int | None
    via: str
    legacy_book: str
    sheet_note: str
    sheet_res_note: str
    sheet_name_note: str
    sheet_renewal: str | None
    res: list[Res] = field(default_factory=list)
    extras: list[Extra] = field(default_factory=list)
    tu_choi: list[dict] = field(default_factory=list)  # 15/12: đợt bảo lưu quản lý không duyệt (bảng reservation_rejections)
    rem: dict[str, tuple[int, str, str | None]] = field(default_factory=dict)  # key → (ngày, nguồn, ai)
    pk: tuple[str, bool, str, str] | None = None  # (tên Pancake, tag bảo lưu, page, conversation)
    pk_phones: list[str] = field(default_factory=list)
    pending_requests: int = 0
    deletion: dict | None = None
    merged: bool = False  # gộp vì ghi chú Pancake (khác Gmail)
    han_kh: int | None = None  # 18/12: hạn kích hoạt (World tính lúc nạp, chỉ khoá chưa kích hoạt)
    mo_lai: dict | None = None  # 18/12: Quản lý đã mở lại khoá hết hạn kích hoạt {ngay, ai, lyDo, han}
    tam: list[tuple[int, int, int | None]] = field(default_factory=list)  # 19/12: tạm dừng – nợ học phí (id, từ, đến; đến trống = đang dừng)

    # ---------- tính
    @property
    def pkg(self) -> dict:
        return package_rule(self.goi)  # gói lạ ⇒ gói mặc định của luật gói

    @property
    def renewal(self) -> bool:
        return self.reg_type == "renewal"

    def tla(self) -> int:
        return sum(r.days for r in self.res if not r.pending)

    def end_without_res(self) -> int | None:
        if self.sd is None:
            return None
        g = self.pkg
        return self.sd + g["days"] + (self.bonus if self.bonus is not None else g["bonus"]) + sum(x.days for x in self.extras) + self.ngay_tam_dung()

    def ngay_tam_dung(self) -> int:
        """19/12 thầy: ngày tạm dừng là khoảng trống, mở lại thì hạn lùi đúng đến − từ ngày. Đợt đang dừng chưa cộng (chưa biết ngày mở)."""
        return sum(e - s for _, s, e in self.tam if e is not None)

    def on_tam(self, T: int) -> bool:
        return any(s <= T and (e is None or T < e) for _, s, e in self.tam)

    def end(self) -> int | None:
        b = self.end_without_res()
        if b is None:
            return None
        return b + (self.tla() if self.pkg["res"] else 0)

    def on_res(self, T: int) -> bool:
        return any(not r.pending and r.s <= T < r.e for r in self.res)

    def het_han_kh(self, T: int) -> bool:
        """18/12 thầy: quá hạn kích hoạt mà chưa học, Quản lý chưa mở lại ⇒ "Hết hạn kích hoạt", không ai kích hoạt được."""
        return self.sd is None and self.han_kh is not None and T > self.han_kh and self.mo_lai is None

    def status(self, T: int) -> tuple[str, str]:
        e = self.end()
        if self.sd is None:
            return ("Hết hạn kích hoạt", "mute") if self.het_han_kh(T) else ("Chưa kích hoạt", "mute")
        if self.sd > T:
            return ("Đã hẹn ngày học", "moi")
        if self.on_tam(T):
            return (TAM_DUNG, "bad")
        if self.on_res(T):
            return ("Đang bảo lưu", "bl")
        if T > e:
            return ("Đã hết hạn", "mute")
        if T == e:
            return ("Hết hạn hôm nay", "bad")
        if e - T <= 10:
            return ("Sắp hết hạn", "warn")
        return ("Đang học", "ok")

    def running_on(self, D: int) -> bool:
        return (self.sd is not None and self.sd <= D and self.end() >= D and not any(not r.pending and r.s <= D < r.e for r in self.res)
                and not self.on_tam(D))

    def res_sorted(self) -> list[Res]:
        return sorted(self.res, key=lambda r: (r.s, r.id))


class World:
    """Ảnh chụp toàn bộ dữ liệu trong bộ nhớ."""

    def __init__(self, db: Session, rev: int):
        self.rev = rev
        self.lock = threading.Lock()
        self._per_day: dict[int, dict] = {}
        snaps = {s.key: s.value for s in db.scalars(select(M.DataSnapshot))}
        self.snap = snaps
        main = snaps.get("main", {})
        self.TS: int | None = main.get("ngay")  # ngày xuất sheet
        self.code_max: int = main.get("maMax") if main.get("maMax") is not None else -1
        den = snaps.get("den", {})
        self.den_from, self.den_to, self.den_read = den.get("tu"), den.get("den"), den.get("doc")

        self.E: dict[int, Enr] = {}
        self.by_code: dict[str, Enr] = {}
        for r in db.execute(select(M.Enrollment)).scalars():
            e = Enr(
                id=r.id, code=r.code, base=r.base_code, sid=r.student_id, fb=r.fb_name, full_name=r.full_name, gmail=r.gmail,
                phone=r.phone, goi=r.package_code, course=r.course_name, study_path=r.study_path, reg_type=r.reg_type,
                rd=d2n(r.registered_on) if r.registered_on else (d2n(r.start_on) or 0), sd=d2n(r.start_on), bonus=r.bonus_days,
                via=r.created_via, legacy_book=r.legacy_book, sheet_note=r.sheet_note, sheet_res_note=r.sheet_reservation_note,
                sheet_name_note=r.sheet_name_note, sheet_renewal=r.sheet_renewal,
            )
            self.E[e.id] = e
            self.by_code[e.code] = e
        for r in db.execute(select(M.Reservation)).scalars():
            e = self.E.get(r.enrollment_id)
            if e:
                e.res.append(Res(r.id, d2n(r.start_on), d2n(r.end_on), r.status == "pending", r.reason, r.requested_by,
                                 d2n(r.requested_on), d2n(r.locked_on), r.edited, r.source, r.approved_by, d2n(r.approved_on)))
        for r in db.execute(select(M.ReservationRejection)).scalars():  # 15/12: đợt quản lý không duyệt (đã xoá khỏi reservations)
            e = self.E.get(r.enrollment_id)
            if e:
                e.tu_choi.append({"s": d2n(r.start_on), "e": d2n(r.end_on), "boi": r.rejected_by, "ngay": d2n(r.rejected_on), "lyDo": r.reason,
                                  "gui": r.requested_by or "", "id": r.id})
        for e in self.E.values():
            e.res.sort(key=lambda x: (x.s, x.id))
        for r in db.execute(select(M.TamDungNo).order_by(M.TamDungNo.tu, M.TamDungNo.id)).scalars():
            e = self.E.get(r.enrollment_id)
            if e:
                e.tam.append((r.id, d2n(r.tu), d2n(r.den) if r.den else None))
        for r in db.execute(select(M.ExtraDay)).scalars():
            e = self.E.get(r.enrollment_id)
            if e:
                e.extras.append(Extra(r.id, r.kind, r.days, r.reason, d2n(r.added_on), r.added_by, r.batch_id, r.source))
        for r in db.execute(select(M.Reminder)).scalars():
            e = self.E.get(r.enrollment_id)
            if e:
                e.rem[r.task_key] = (d2n(r.done_on), r.source, r.marked_by)
        self.conv_codes: dict[str, set[str]] = defaultdict(set)  # PK_CONV bản gốc: hội thoại → các mã khoá đã nối
        for r in db.execute(select(M.PancakeLink)).scalars():
            if r.conversation_id:
                self.conv_codes[r.conversation_id].add(r.enrollment_code)
            e = self.by_code.get(r.enrollment_code)
            if e:
                e.pk = (r.customer_name, r.reservation_tag, r.page, r.conversation_id)
        for r in db.execute(select(M.PancakePhone)).scalars():
            e = self.by_code.get(r.enrollment_code)
            if e:
                e.pk_phones.append(r.phone)
        # 19/12 thầy duyệt Chuyển hồ sơ: hội thoại đã chuyển thắng hội thoại máy quét đọc từ ghi chú (hội thoại cũ vẫn còn mã khoá).
        # Nick phụ (A2) chỉ thêm vào bảng hội thoại → mã. Khoá đổi người học (B, C): nhớ ngày chuyển để tiến độ chỉ tính từ đó.
        from .chuyen import da_hieu_luc

        self.chuyen_nguoi: dict[int, int] = {}
        for x in da_hieu_luc(db):
            e = self.E.get(x.enrollment_id)
            conv = (x.moi or {}).get("conv")
            if not e:
                continue
            if x.loai in ("B", "C") and x.hieu_luc_at:
                self.chuyen_nguoi[e.id] = d2n(x.hieu_luc_at.date())
            if not conv:
                continue
            if x.loai != "A2" and e.pk and e.pk[3]:
                self.conv_codes[e.pk[3]].discard(e.code)
            self.conv_codes[conv].add(e.code)
            if x.loai != "A2":
                e.pk = ((x.moi or {}).get("fb") or (e.pk[0] if e.pk else e.fb), False, (x.moi or {}).get("page") or "LON", conv)
        for r in db.execute(select(M.ExtraDayRequest).where(M.ExtraDayRequest.status == "pending")).scalars():
            e = self.E.get(r.enrollment_id)
            if e:
                e.pending_requests += 1
        for r in db.execute(select(M.DeletionRequest).where(M.DeletionRequest.status == "pending")).scalars():
            e = self.E.get(r.enrollment_id)
            if e:
                e.deletion = {"id": r.id, "by": r.requested_by, "on": d2n(r.requested_on), "reason": r.reason}
        merged = {(a, b) for a, b in db.execute(select(M.MergePair.code_a, M.MergePair.code_b))}
        merged_codes = {c for p in merged for c in p}
        self.sales_phones: dict[str, list[str]] = defaultdict(list)
        for g, p in db.execute(select(M.SalesPhone.gmail, M.SalesPhone.phone)):
            self.sales_phones[g].append(p)
        self.salutation: dict[int, str | None] = {s.id: s.salutation for s in db.scalars(select(M.Student))}
        from .rules import fold as _fold

        self.notes_text: dict[int, str] = defaultdict(str)
        for eid, body in db.execute(select(M.Note.enrollment_id, M.Note.body)):
            self.notes_text[eid] += " " + _fold(body)
        self.released = sorted(c for (c,) in db.execute(select(M.ReleasedCode.code)))

        # 12/12: ngày gửi bài gần nhất của từng mã (tiến độ học) ⇒ kiểu nhắc lần 1 khi đã có khoá mới
        self.last_work_on: dict[str, int] = {
            c: d2n(d) for c, d in db.execute(select(M.ProgressEvent.enrollment_code, func.max(M.ProgressEvent.last_on)).group_by(M.ProgressEvent.enrollment_code)) if d
        }

        # nhóm theo học viên
        self.P: dict[int, list[Enr]] = defaultdict(list)
        for e in self.E.values():
            self.P[e.sid].append(e)
        for sid, ds in self.P.items():
            ds.sort(key=lambda x: (x.rd, x.id))
            gm = {x.gmail.strip().lower() for x in ds}
            if len(gm) > 1:
                for x in ds:
                    if x.base in merged_codes:
                        x.merged = True
        self.by_conv: dict[str, list[Enr]] = defaultdict(list)
        for e in self.E.values():
            if e.pk and e.pk[3]:
                self.by_conv[e.pk[3]].append(e)
        # 18/12: hạn kích hoạt (cần same_person ⇒ sau khi đã nhóm) + dấu Quản lý mở lại
        for e in self.E.values():
            if e.sd is None and e.rd:
                e.han_kh = self.activation(e)[0]
        for r in db.execute(select(M.ActivationReopen)).scalars():
            e = self.E.get(r.enrollment_id)
            if e:
                e.mo_lai = {"ngay": d2n(r.reopened_on), "ai": r.reopened_by, "lyDo": r.reason, "han": d2n(r.deadline_on)}

        # đèn Pancake
        self.signals: dict[tuple[str, str, int], tuple[bool, bool, int | None, bool]] = {}
        for r in db.execute(select(M.ReminderSignal)).scalars():
            self.signals[(r.base_code, r.kind, d2n(r.day))] = (r.staff_message, r.matched, d2n(r.matched_on), r.bulk)
        self.has_signals = bool(self.signals) and self.den_from is not None
        # dấu hiệu gia hạn
        self.renew_sig: dict[str, list[tuple[int, str]]] | None = None
        rs = defaultdict(list)
        for r in db.execute(select(M.RenewalSignal)).scalars():
            rs[r.base_code].append((d2n(r.day), r.kind))
        if rs or snaps.get("gh", {}).get("luc"):
            self.renew_sig = dict(rs)
        # đơn Sales chờ hồ sơ (gom theo học viên)
        self.sales_by_student: dict[int, list[dict]] = defaultdict(list)
        self.has_sales = False
        by_gm: dict[str, int] = {}
        for e in sorted(self.E.values(), key=lambda x: x.id):
            g = norm_gmail_loose(e.gmail)
            if g and g not in by_gm:
                by_gm[g] = e.sid
        for o in db.execute(select(M.SalesOrder)).scalars():
            self.has_sales = True
            d = d2n(o.closed_on)
            sid = by_gm.get(norm_gmail_loose(o.gmail))
            hs = self.P.get(sid, []) if sid else []
            if any(h.rd >= d - SALES_BEFORE for h in hs):
                continue
            if sid:
                self.sales_by_student[sid].append({"d": d, "seller": o.seller})

    # ------------------------------------------------------------ tiện ích
    def person(self, sid: int) -> list[Enr]:
        return self.P.get(sid, [])

    def summary(self, e: Enr, T: int) -> dict:
        st = e.status(T)
        return {
            "id": e.id, "code": e.code, "baseCode": e.base, "studentId": e.sid, "fb": e.fb, "goi": e.goi,
            "status": st[0], "tone": st[1], "pancake": self.pk_info(e),
        }

    @staticmethod
    def pk_info(e: Enr) -> dict | None:
        if not e.pk:
            return None
        return {"name": e.pk[0], "page": e.pk[2], "conv": e.pk[3] or None}

    def phones(self, e: Enr) -> list[str]:
        ds = [e.phone, *self.sales_phones.get(e.gmail.strip().lower(), []), *e.pk_phones]
        out = []
        for x in ds:
            x = norm_phone(x)
            if x and x not in out:
                out.append(x)
        return out

    def next_code(self, released: list[str]) -> str:
        taken = {e.base for e in self.E.values()}
        for c in sorted(released):
            if c not in taken:
                return c
        n = max([self.code_max] + [code_num(e.code) for e in self.E.values()]) + 1
        while num_code(n) in taken:
            n += 1
        return num_code(n) or ""

    # ------------------------------------------------------------ gia hạn (máy tự xác nhận)
    def renewals(self, T: int) -> dict[int, tuple[str | None, str]]:
        cache = self._day(T)
        if "renew" in cache:
            return cache["renew"]
        out = {e.id: self._renewal(e, T) for e in self.E.values()}
        cache["renew"] = out
        return out

    def same_person(self, h: Enr) -> dict[int, Enr]:
        """Cùng một học viên: cùng người (Gmail đã gộp) hoặc cùng hội thoại Pancake (cung trong giaHanTu bản gốc)."""
        cung = {x.id: x for x in self.person(h.sid)}
        if h.pk and h.pk[3]:
            for x in self.by_conv.get(h.pk[3], []):
                cung[x.id] = x
        return cung

    def _after(self, h: Enr, cung: dict[int, Enr]) -> list[Enr]:
        big = 10**9
        return sorted(
            (x for x in cung.values() if x.id != h.id and (x.rd > h.rd or (x.rd == h.rd and (x.sd if x.sd is not None else big) > (h.sd if h.sd is not None else big)))),
            key=lambda x: x.rd,
        )

    def new_course(self, h: Enr) -> Enr | None:
        """Hồ sơ mới của khoá này (h._moi bản gốc 12/12): hồ sơ gia hạn, hoặc đăng ký lại trong 30 ngày sau hết hạn."""
        c = self.__dict__.setdefault("_moi", {})
        if h.id not in c:
            e = h.end()
            c[h.id] = None if e is None else next((x for x in self._after(h, self.same_person(h)) if x.renewal or x.rd <= e + RENEW_RETURN_WINDOW), None)
        return c[h.id]

    def sales_order(self, h: Enr) -> dict | None:
        """Đơn Sales chốt sau khoá này (sớm nhất), dùng khi chưa có hồ sơ mới."""
        if not self.has_sales:
            return None
        orders = [o for sid in {x.sid for x in self.same_person(h).values()} for o in self.sales_by_student.get(sid, []) if o["d"] > h.rd + SALES_BEFORE]
        return min(orders, key=lambda o: o["d"]) if orders else None

    def activate_from(self, h: Enr) -> int | None:
        """_tuKH bản gốc 12/12: khoá chưa kích hoạt đăng ký khi khoá cũ chưa hết ⇒ hạn kích hoạt tính từ ngày hết hạn khoá cũ."""
        c = self.__dict__.setdefault("_tuKH", {})
        if h.id not in c:
            c[h.id] = kich_hoat.tu_kich_hoat(h, self.same_person(h).values())
        return c[h.id]

    def activation(self, h: Enr) -> tuple[int, int | None]:
        """(hạn kích hoạt, ngày bắt đầu tính nếu là ngày hết hạn khoá cũ)."""
        tu = self.activate_from(h)
        return kich_hoat.han_kich_hoat(h.rd, tu), tu

    def last_work(self, h: Enr) -> int | None:
        """baiCuoiTD bản gốc: ngày gần nhất học viên gửi bài (tiến độ học, tien-do.json)."""
        return self.last_work_on.get(h.code, self.last_work_on.get(h.base))

    def _renewal(self, h: Enr, T: int) -> tuple[str | None, str]:
        e = h.end()
        if e is None:
            return (None, "")
        cung = self.same_person(h)
        sau = self._after(h, cung)
        moi = self.new_course(h)
        if moi:
            return ("Đã gia hạn", "có hồ sơ mới " + moi.code)
        o = self.sales_order(h)
        if o:
            return ("Đã gia hạn", f"Sales đã chốt {fmt_s(o['d'])}{' (' + o['seller'] + ')' if o['seller'] else ''}, chưa có hồ sơ mới")
        quay = sau[0] if sau else None
        dh = self.renew_sig.get(h.base) if self.renew_sig is not None else None
        if dh:
            trong = [(n, k) for n, k in dh if e - 21 <= n <= T]
            co = lambda k: [n for n, kk in trong if kk == k]  # noqa: E731
            ck, gh, xn, tc = co("ck"), co("gh"), co("xn"), co("tc")
            if xn and gh:
                return ("Đã gia hạn", f"Pancake: GV đã xác nhận gia hạn {fmt_s(max(xn))}, chưa có hồ sơ mới")
            ck_gh = [c for c in ck if any(abs(g - c) <= 14 for g in gh)]
            if ck_gh:
                return ("Đã gia hạn", f"Pancake: học viên chuyển khoản gia hạn {fmt_s(max(ck_gh))}, chưa có hồ sơ mới")
            if tc:
                return ("Không gia hạn", f"Pancake: học viên nói không học tiếp {fmt_s(max(tc))}")
        if quay and T - e > RENEW_NO_AFTER:
            return ("Không gia hạn", f"hết hạn rồi {quay.rd - e} ngày sau mới quay lại học ({quay.code})")
        if T - e > RENEW_NO_AFTER:
            return ("Không gia hạn", f"hết hạn {T - e} ngày, chưa thấy gia hạn")
        if T >= e - 7:
            return (None, "chưa thấy dấu hiệu trên Pancake" if dh else "chưa đọc Pancake của mã này" if self.renew_sig is not None else "")
        return (None, "")

    # ------------------------------------------------------------ việc CSKH
    live_ver = 0

    def reset_live(self, ver: int) -> None:
        """File Trợ lý vừa đổi: bỏ bảng việc đã tính sẵn (dữ liệu khác giữ nguyên)."""
        with self.lock:
            for c in self._per_day.values():
                c.pop("tasks", None)
            self.live_ver = ver

    def _day(self, T: int) -> dict:
        with self.lock:
            if T not in self._per_day:
                if len(self._per_day) > 8:
                    self._per_day.pop(next(iter(self._per_day)))
                self._per_day[T] = {}
            return self._per_day[T]

    def task_days(self, h: Enr) -> set[int]:
        """Các ngày tasks_on có thể ra việc (ngayCo của Trợ lý): đầu tháng nhắc kích hoạt, ngày bắt đầu, hết hạn - 7, hết hạn, hết bảo lưu.
        Còn tồn giữ việc từ MOC_TON (câu 15) nên không lặp từng ngày."""
        out: set[int] = set()
        if h.sd is None and h.rd is not None:
            out.add(month_start(self.activation(h)[0]))
        if h.sd is not None:
            out.add(h.sd)
        e = h.end()
        if e is not None:
            out.update((e - 7, e))
        out.update(r.e for r in h.res_sorted() if not r.pending and r.e is not None)
        return out

    def tasks_on(self, h: Enr, D: int, T: int) -> list[dict]:
        out = []
        if h.sd is None and h.rd is not None:
            hk, tu = self.activation(h)
            # 18/12 BÍ THƯ duyệt: qua hạn (Hết hạn kích hoạt) thì bỏ dòng nhắc, kể cả dòng đang ở Còn tồn. viec-cskh.mjs cùng luật.
            if month_start(hk) == D and T <= hk:
                out.append({"key": f"kh@{iso(hk)}", "group": "kh",
                            "text": f"Nhắc kích hoạt: hạn {fmt(hk)} (6 tháng từ {kich_hoat.tu_chu(h.rd, tu)})"})
        if h.sd == D and h.sd - h.rd >= 3:
            out.append({"key": "hoc", "group": "hoc", "text": "Bắt đầu học"})
        e = h.end()
        if e is not None and not h.on_tam(D):  # 19/12: đang tạm dừng – nợ học phí thì không nhắc hết hạn
            kq, ly = self.renewals(T)[h.id]
            gh = f" · đã gia hạn: {ly}" if kq == "Đã gia hạn" else ""
            if e - 7 == D:
                out.append({"key": f"l1@{iso(e)}", "group": "khoa", "text": f"Nhắc lần 1: còn 7 ngày, hết hạn {fmt_s(e)}{gh}"})
            if e == D:
                out.append({"key": f"l2@{iso(e)}", "group": "khoa", "text": f"Nhắc lần 2: hết hạn hôm nay{gh}"})
        for i, r in enumerate(h.res_sorted()):
            if not r.pending and r.e == D:
                out.append({"key": f"bl:{r.id}", "group": "bl", "text": f"Hết bảo lưu đợt {i + 1}, mời học lại", "resIndex": i})
        return out

    @staticmethod
    def kind_of(key: str) -> str:
        return "hoc" if key == "hoc" else key[:2]

    def done_value(self, h: Enr, key: str, D: int) -> int | None:
        """Ngày đã nhắc; -1 = sheet cũ không ghi ngày nhưng việc đã qua (coi như đã làm)."""
        if key in h.rem:
            return h.rem[key][0]
        TS = self.TS
        if h.via != "sheet" or TS is None:
            return None
        k = self.kind_of(key)
        if k == "hoc" and h.sd is not None and h.sd < TS:
            return -1
        if k == "bl":
            r = next((x for x in h.res if f"bl:{x.id}" == key), None)
            if r and r.source == "sheet" and r.e < TS:
                return -1
        # sheet cũ không ghi ngày nhắc ⇒ việc trước mốc coi như đã xong (trước 19/12: trước TS - 7; nay trước MOC_TON, câu 15)
        cu = min(TS - TON_GAN, MOC_TON)
        if k == "l1":
            e = d2n_iso(key[3:])
            if e is not None and e - 7 < cu:
                return -1
        if k == "l2":
            e = d2n_iso(key[3:])
            if e is not None and e < cu:
                return -1
        return None

    def light(self, h: Enr, key: str, group: str, D: int, T: int) -> dict | None:
        k = self.kind_of(key)
        # Trợ lý (máy chủ đọc Pancake 30 phút/lần) xác nhận trước; giữ bằng chứng: ngày, người gửi, cách nhận ra
        x = tro_ly.live()["xn"].get(f"{h.code}|{tro_ly.old_key(h, key)}")
        if x and x.get("tt") == "xanh":
            return {"color": "xanh", "text": (x.get("ly") or "Máy thấy tin nhắc") + (f" · {x['nguoi']}" if x.get("nguoi") else "")
                    + f" ({tro_ly.CACH.get(x.get('cach'), 'máy')})", "by": "tro-ly"}
        if x and x.get("tt") and x.get("tt") != "xam":
            return {"color": x["tt"], "text": x.get("ly") or "", "by": "tro-ly"}
        if k == "kh":
            return None
        # 30/11 thầy: Nhắc 1 do máy chủ tự đọc Pancake xác nhận (tin có câu mẫu /nhac1), ghi vào phieu/ds.json
        if k == "l1":
            p = (tro_ly.live().get("pd") or {}).get(h.code)
            if p and p.get("n1") is not None and p.get("ed") == D + 7:
                return {"color": "xanh", "text": "Máy thấy tin Nhắc 1 ngày " + fmt_s(p["n1"]), "by": "tro-ly"}
        if not self.has_signals or D < self.den_from or D > self.den_to:
            return None
        r = self.signals.get((h.base, k, D))
        if not r:
            return {"color": "xam", "text": "Chưa nối được hội thoại Pancake"}
        nv, khop, nk, loat = r
        if khop and not loat and nk is not None and nk <= T:
            return {"color": "xanh", "text": "Máy thấy tin nhắc ngày " + fmt_s(nk)}
        if T <= D:
            return {"color": "cho", "text": "Chưa thấy tin, máy sẽ đọc lại"}
        if khop and nk is not None and nk <= T:
            return {"color": "vang", "text": "Chỉ thấy tin gửi hàng loạt, xem lại"}
        if nv:
            return {"color": "vang", "text": "Có tin nhân viên, chưa rõ là tin nhắc"}
        if group == "bl" and h.pk and not h.pk[1]:
            return {"color": "vang", "text": "Không thấy tin, nhưng tag bảo lưu đã gỡ"}
        return {"color": "do", "text": "Chưa thấy tin nhắc nào"}

    @staticmethod
    def tra_bai_kem(h: Enr) -> bool:
        """14/12 thầy: trả bài kém thì không có phiếu, Nhắc 2 dùng câu không phiếu. Máy chủ Trợ lý tính (lib/tra-bai-kem.mjs), ghi vào phieu/ds.json."""
        return bool(((tro_ly.live().get("pd") or {}).get(h.code) or {}).get("kem"))

    @staticmethod
    def it_clip(h: Enr) -> bool:
        """15/12 thầy: tới mốc Nhắc 1 mà trả bài kém thì chọn sẵn câu "không nhận được clip". Máy chủ Trợ lý tính, cờ kem1 theo đúng ngày hết hạn."""
        k = ((tro_ly.live().get("pd") or {}).get(h.code) or {}).get("kem1") or {}
        return bool(k.get("kem")) and k.get("ed") == h.end()

    @staticmethod
    def phieu(h: Enr, T: int) -> dict | None:
        """Phiếu đánh giá cuối khoá: có rồi ⇒ số trang ảnh; chưa có và sắp hết hạn ⇒ ngày máy sẽ tạo (nutPhieu bản gốc)."""
        # 14/12 thầy: web chỉ hiện phiếu khung mới (phieu/moi.json); phiếu máy viết theo khung cũ không hiện nữa, file vẫn giữ.
        if World.tra_bai_kem(h):
            return {"done": False, "code": h.code, "none": True}
        m = (tro_ly.live().get("pm") or {}).get(h.code)
        if m:
            return {"done": True, "code": f"{h.code}-moi", "pages": int(m.get("trang") or 1), "test": bool(m.get("thu")), "v": str(m.get("luc") or "")}
        if ((tro_ly.live().get("pd") or {}).get(h.code) or {}).get("xong"):
            return None
        e = h.end()
        if h.sd is None or e is None or e < T or e - T > 7 or h.on_res(T):
            return None
        return {"done": False, "code": h.code, "makeOn": iso(max(T, e - 1))}

    def task_view(self, h: Enr, t: dict, D: int, T: int, overdue: bool) -> dict:
        key = t["key"]
        manual = h.rem.get(key) if h.rem.get(key, (0, ""))[1] == "manual" else None
        man = {"by": manual[2], "on": iso(manual[0]), "via": "local"} if manual else None
        tid = f"{h.code}|{tro_ly.old_key(h, key)}"
        nt = tro_ly.live()["nt"].get(tid)
        if nt:  # dấu bấm tay lưu ở máy chủ Trợ lý (dùng chung với bản cũ)
            man = {"by": nt.get("ai") or "CSKH", "on": iso(nt.get("ngay")), "via": "pancake" if nt.get("tl") else "tro-ly"}
        L = self.light(h, key, t["group"], D, T)
        dv = self.done_value(h, key, D)
        done = bool(man) or (L["color"] == "xanh" if L else dv is not None)
        bo = tro_ly.live()["nt_bo"].get(tid)
        v = {
            "id": f"{h.id}|{key}", "key": key, "oldId": tid, "group": t["group"], "kind": self.kind_of(key), "day": iso(D), "text": t["text"],
            "overdue": overdue, "done": done, "doneOn": iso(dv) if dv is not None and dv >= 0 else None,
            "manual": man, "light": L, "enrollment": self.summary(h, T),
            "leftToday": {"reason": bo.get("lydo", ""), "by": bo.get("ai", "")} if bo and bo.get("ngay") == T and not done else None,
            "phieu": self.phieu(h, T) if t["group"] == "khoa" and key.startswith("l2") else None,
        }
        rs = None
        if "resIndex" in t:
            v["resIndex"] = t["resIndex"]
            b = h.res_sorted()
            rs = b[t["resIndex"]].s if t["resIndex"] < len(b) else None
        # Thông tin để giao diện soạn tin nhắn mẫu
        v["msg"] = {"salutation": self.salutation.get(h.sid), "regType": h.reg_type, "rd": iso(h.rd), "sd": iso(h.sd), "end": iso(h.end()),
                    "resStart": iso(rs), "pancakeName": h.pk[0] if h.pk else ""}
        # 11/12 thầy: nhắc lần 1 mà học viên đã có khoá mới chưa kích hoạt ⇒ bộ kiểu riêng (KIEU_KM bản gốc)
        loai = self.kind_of(key)
        if loai in ("l1", "l2"):
            # 14/12 thầy: đã gia hạn thì không đưa câu mời gia hạn (cùng luật với Trợ lý, kich_hoat.khong_dien)
            moi = self.new_course(h)
            don = None if moi else self.sales_order(h)
            v["msg"]["noTemplate"] = kich_hoat.khong_dien(loai, self.renewals(T)[h.id][0] == "Đã gia hạn", moi, don["d"] if don else None) or None
        if loai == "l2" and self.tra_bai_kem(h):
            v["msg"]["noReport"] = True
        if loai == "l1" and self.it_clip(h):
            v["msg"]["fewClips"] = True
        if loai == "l2" and v["msg"]["noTemplate"] is None and self.renewals(T)[h.id][0] == "Đã gia hạn":
            k2 = kich_hoat.khoa_moi_nhac2(h, moi or kich_hoat.khoa_moi_tu_don(don["d"] if don else None))
            if k2:
                v["msg"]["newCourse2"] = {**k2, "since": iso(k2["since"]), "activateBy": iso(k2["activateBy"])}
        # 19/12 thầy (câu 17): Nhắc học bỏ các tin trong bộ tài liệu mà Sales đã gửi lúc tạo hồ sơ; đủ cả 4 thì không điền
        if key == "hoc":
            da = tro_ly.tin_sales_da_gui(h.code) or tro_ly.tin_sales_da_gui(h.base)
            v["msg"]["salesSent"] = [m for m in tro_ly.BO_TAI_LIEU if m in da]
            if len(v["msg"]["salesSent"]) == len(tro_ly.BO_TAI_LIEU):
                v["msg"]["noTemplate"] = "Sales đã gửi đủ bộ tài liệu lúc tạo hồ sơ, không cần gửi lại."
        if loai == "l1":
            km = kich_hoat.khoa_moi_info(h, moi or kich_hoat.khoa_moi_tu_don(don["d"] if don else None), self.last_work(h), T)
            if km:
                v["msg"]["newCourse"] = {**km, "activateFrom": iso(km["activateFrom"]), "activateBy": iso(km["activateBy"]), "lastWork": iso(km["lastWork"])}
        # 02/12: dòng "máy định tháo tag Bảo lưu" (tag-bao-luu.json, chỉ báo)
        if t["group"] == "bl":
            v["tag"] = tag_bao_luu.dong(tid) or None
        if t["group"] == "khoa" and done:
            kq, ly = self.renewals(T)[h.id]
            v["renewal"] = {"result": kq, "why": ly}
        return v

    def task_list(self, T: int) -> dict:
        cache = self._day(T)
        if "tasks" in cache:
            return cache["tasks"]
        today, overdue = [], []
        tu = min(T - TON_GAN, MOC_TON)
        for h in self.E.values():
            for D in sorted(self.task_days(h)):
                if D < tu or D > T:
                    continue
                for t in self.tasks_on(h, D, T):
                    if D == T:
                        today.append(self.task_view(h, t, D, T, False))
                    else:
                        v = self.task_view(h, t, D, T, True)
                        if not v["done"] or (v["manual"] and v["manual"]["on"] == iso(T)):
                            if D < T - TON_GAN:
                                v["old"] = True
                            overdue.append(v)
        # như bản gốc (dsViec): giữ thứ tự hồ sơ trong sheet, không xếp lại theo tên
        cache["tasks"] = {"today": today, "overdue": overdue}
        return cache["tasks"]

    # ------------------------------------------------------------ quyền xem video (luật Drive đã chốt)
    def other_running(self, h: Enr, T: int) -> Enr | None:
        return next((x for x in self.person(h.sid) if x.id != h.id and x.status(T)[0] in RUNNING), None)

    def video_today(self, T: int) -> dict:
        go, give, keep = [], [], []
        for h in self.E.values():
            e = h.end()
            ds = self.person(h.sid)
            for _, s, en in h.tam:  # 19/12: tạm dừng – nợ học phí khoá video như bảo lưu, mở lại thì cấp lại; không xoá gì
                if s == T:
                    k = self.other_running(h, T)
                    if k:
                        keep.append({"e": h, "why": f"tạm dừng – nợ học phí nhưng khoá {k.code} đang chạy, giữ quyền"})
                    else:
                        go.append({"e": h, "k": f"td{s}", "why": f"Tạm dừng – nợ học phí từ {fmt_s(s)}"})
                if en is not None and en == T and en > s:
                    give.append({"e": h, "k": f"mtd{s}", "why": f"Mở lại sau tạm dừng – nợ học phí từ {fmt_s(s)}"})
            if e is not None and e == T - 1 and not h.on_tam(T - 1):
                k = self.other_running(h, T)
                if k:
                    keep.append({"e": h, "why": f"hết hạn {fmt_s(e)} nhưng khoá {k.code} đang chạy nối liền, giữ quyền"})
                else:
                    m = next((x for x in ds if x.id != h.id and x.rd >= h.rd and (x.sd is None or x.sd > T)), None)
                    kq, ly = self.renewals(T)[h.id]
                    extra = (f" · khoá {m.code} {'chưa kích hoạt' if m.sd is None else 'bắt đầu ' + fmt_s(m.sd)}" if m
                             else f" · {ly}" if kq == "Đã gia hạn" and ly else "")
                    go.append({"e": h, "k": "het", "why": f"Hết hạn {fmt_s(e)}{extra}"})
            for i, r in enumerate(h.res_sorted()):
                if r.pending:
                    continue
                if r.s + 1 == T:
                    k = self.other_running(h, T)
                    if k:
                        keep.append({"e": h, "why": f"bắt đầu bảo lưu nhưng khoá {k.code} đang chạy, giữ quyền"})
                    else:
                        go.append({"e": h, "k": f"bl{r.id}", "why": f"Bắt đầu bảo lưu {fmt_s(r.s)}, nghỉ tới {fmt_s(r.e)}"})
                if r.e - 1 == T:
                    give.append({"e": h, "k": f"hbl{r.id}", "why": f"Hết bảo lưu {fmt_s(r.e)}, học lại từ ngày đó"})
            prev = any(x.id != h.id and x.running_on(T - 1) for x in ds)
            if h.renewal and h.sd == T and not prev:
                give.append({"e": h, "k": "gh", "why": "Khoá gia hạn bắt đầu hôm nay"})
            elif not h.renewal and h.sd == T and h.sd - h.rd >= VIDEO_FAR_START and not prev:
                give.append({"e": h, "k": "bd", "why": f"Bắt đầu học hôm nay (hẹn từ lúc đăng ký {fmt_s(h.rd)})"})
        return {"go": go, "give": give, "keep": keep}

    def video_events(self, sid: int) -> list[dict]:
        ds = self.person(sid)
        ev = []

        def other(h: Enr, D: int) -> bool:
            return any(x.id != h.id and x.running_on(D) for x in ds)

        for h in ds:
            if h.sd is None:
                continue
            e = h.end()
            if h.renewal:
                if not other(h, h.sd - 1):
                    ev.append({"d": h.sd, "give": True, "by": "Máy", "why": f"Khoá gia hạn {h.code} bắt đầu"})
            elif h.sd - h.rd >= VIDEO_FAR_START:
                ev.append({"d": h.sd, "give": True, "by": "Máy", "why": f"Bắt đầu học {h.code} (hẹn xa, máy cấp ngày bắt đầu)"})
            else:
                ev.append({"d": h.rd, "give": True, "by": "Sales", "why": f"Chốt khoá {h.code}"})
            for i, r in enumerate(h.res_sorted()):
                if r.pending:
                    continue
                if not other(h, r.s + 1):
                    ev.append({"d": r.s + 1, "give": False, "by": "Máy", "why": f"Bảo lưu đợt {i + 1} từ {fmt_s(r.s)} ({h.code})"})
                if not other(h, r.e - 1):
                    ev.append({"d": r.e - 1, "give": True, "by": "Máy", "why": f"Mai hết bảo lưu đợt {i + 1}, học lại {fmt_s(r.e)} ({h.code})"})
            for tid, s, en in h.tam:
                if not other(h, s):
                    ev.append({"d": s, "give": False, "by": "Quản lý", "why": f"Tạm dừng – nợ học phí từ {fmt_s(s)} ({h.code})", "tam": (tid, "tam")})
                if en is not None and en > s and not other(h, en):
                    ev.append({"d": en, "give": True, "by": "Quản lý", "why": f"Mở lại sau tạm dừng – nợ học phí ({h.code})", "tam": (tid, "mo")})
            if not other(h, e + 1):
                ev.append({"d": e + 1, "give": False, "by": "Máy", "why": f"Hết hạn {h.code} ngày {fmt_s(e)}", "het": h.id})
        # Cùng ngày: tắt trước, bật sau (hết hạn khoá cũ, khoá gia hạn bắt đầu ⇒ vẫn có quyền). Riêng Tạm dừng – nợ học phí đứng sau cùng:
        # chốt khoá rồi Quản lý tạm dừng ngay trong ngày thì phải là đã khoá (8128 thử 19/12).
        ev.sort(key=lambda x: (x["d"], 2 if x.get("tam", (0, ""))[1] == "tam" else 1 if x["give"] else 0))
        return ev

    def video_state(self, sid: int, T: int) -> str:
        past = [x for x in self.video_events(sid) if x["d"] <= T]
        if not past:
            return "none"
        return "on" if past[-1]["give"] else "off"

    # ------------------------------------------------------------ học viên (người)
    def people(self, T: int) -> list[dict]:
        out = []
        for sid, ds in self.P.items():
            act = sorted((h for h in ds if h.status(T)[0] in ACTIVE), key=lambda x: -(x.sd or 0))
            cur = act[0] if act else next((h for h in ds if h.status(T)[0] == "Đã hẹn ngày học"), ds[-1])
            out.append({"sid": sid, "ds": ds, "cur": cur, "fb": cur.fb, "tt": cur.status(T)[0], "e": cur.end(), "newest": ds[-1].rd})
        return out

    def current_of(self, sid: int, T: int) -> Enr:
        ds = self.person(sid)
        act = sorted((h for h in ds if h.status(T)[0] in ACTIVE), key=lambda x: -(x.sd or 0))
        return act[0] if act else next((h for h in ds if h.status(T)[0] == "Đã hẹn ngày học"), ds[-1])

    def search_text(self, h: Enr) -> str:
        from .rules import fold

        return fold(" ".join([h.code, h.fb, h.full_name, h.gmail, h.sheet_note, h.sheet_res_note, h.sheet_name_note]))

    def match(self, h: Enr, q: str, qs: str) -> bool:
        if q in self._search_index(h) or (h.id in self.notes_text and q in self.notes_text[h.id]):
            return True
        return len(qs) >= 6 and any(qs in p for p in self.phones(h))

    def search(self, q: str, limit: int = 6) -> list[Enr]:
        from .rules import digits_query, fold

        qs = digits_query(q)
        qf = fold(q).strip()
        if len(qf) < 2:
            return []
        out = []
        for h in self.E.values():
            if self.match(h, qf, qs):
                out.append(h)
                if len(out) >= limit:
                    break
        return out

    def _search_index(self, h: Enr) -> str:
        idx = getattr(self, "_sidx", None)
        if idx is None:
            idx = self._sidx = {}
        if h.id not in idx:
            idx[h.id] = self.search_text(h)
        return idx[h.id]


def d2n_iso(s: str) -> int | None:
    from .rules import from_iso

    try:
        return from_iso(s)
    except ValueError:
        return None


# ---------------------------------------------------------------- bộ nhớ đệm toàn cục
_cache: dict[str, Any] = {"world": None}
_cache_lock = threading.Lock()


def current_rev(db: Session) -> int:
    s = db.get(M.DataSnapshot, "rev")
    return int(s.value.get("n", 0)) if s else 0


def bump_rev(db: Session) -> None:
    """Gọi trong cùng giao dịch với mỗi lần ghi."""
    s = db.get(M.DataSnapshot, "rev")
    if s is None:
        db.add(M.DataSnapshot(key="rev", value={"n": 1}))
    else:
        s.value = {"n": int(s.value.get("n", 0)) + 1}


def get_world(db: Session) -> World:
    tro_ly.refresh(db)  # đọc lại file Trợ lý nếu vừa đổi (15 giây xem một lần)
    rev, lv = current_rev(db), tro_ly.live_version()
    w = _cache["world"]
    if w is not None and w.rev == rev:
        if w.live_ver != lv:
            w.reset_live(lv)
        return w
    with _cache_lock:
        w = _cache["world"]
        if w is None or w.rev != rev:
            w = World(db, rev)
            w.live_ver = lv
            _cache["world"] = w
        return w


def reg_label(t: str) -> str:
    return REG_LABEL.get(t, t)


__all__ = ["World", "Enr", "Res", "Extra", "get_world", "bump_rev", "STATUS_ORDER", "ACTIVE", "RUNNING", "TASK_NAMES", "RES_MAX", "reg_label"]
