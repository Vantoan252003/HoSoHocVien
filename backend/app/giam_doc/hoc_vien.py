"""Số học viên, mục Cần để mắt và việc Quản lý tự quyết cho khung Giám đốc. Chỉ đọc: cơ sở dữ liệu web (World) + file Trợ lý."""
from __future__ import annotations

import datetime as dt
from collections import Counter

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.models import AuditLog, Staff
from ..ho_so import models as M
from ..ho_so import tro_ly, views
from ..ho_so.engine import ACTIVE, RUNNING, STATUS_ORDER, World
from ..ho_so.rules import SALES_BEFORE, d2n, fmt, fmt_s, iso, n2d, norm_gmail_loose

TEN_MANG = {"O": "Online", "V": "Video call", "S": "Sách"}
SAP_HET = 30  # ngày
TUAN = 12
GIU_NHAT_KY = 40  # số dòng mới nhất ở bảng Quản lý tự quyết

# Ngưỡng của mục Cần để mắt: từ bao nhiêu thì mới hiện. Dự phóng của bản thiết kế 14/12, thầy chưa chốt.
CHO_SACH = 14  # đã trả tiền quá số ngày này mà chưa nhận sách
CHO_GHI = 3  # chốt đơn quá số ngày này mà chưa ghi tình trạng giao
NGUONG = {"sach": 1, "hetHan": 1, "chuaHoSo": 1, "nhac": 50, "giao": 10, "cskh": 10}
TOI_DA = 5


def _bang(cot: list[str], dong: list[dict]) -> dict:
    """Danh sách chung cho giao diện: tên cột, mỗi dòng có sid (mở hồ sơ được) hoặc None. Cột đầu là chữ chính."""
    return {"cot": cot, "dong": dong}


# ------------------------------------------------------------------ học viên
def dem(w: World, T: int) -> dict:
    tt = Counter(h.status(T)[0] for h in w.E.values())
    sap = sap_het(w, T)
    return {"dangHoc": sum(tt[s] for s in RUNNING), "baoLuu": tt["Đang bảo lưu"], "trangThai": [{"ten": s, "n": tt[s]} for s in STATUS_ORDER],
            "sapHet": {"ngay": SAP_HET, "tong": len(sap), "giaHan": sum(g for _, g in sap)}}


def sap_het(w: World, T: int, ngay: int = SAP_HET) -> list[tuple]:
    """(hồ sơ, đã gia hạn chưa) của học viên đang học hoặc bảo lưu, hết hạn trong số ngày tới. Gần hết đứng trước."""
    r = w.renewals(T)
    ds = [h for h in w.E.values() if h.status(T)[0] in ACTIVE and h.end() is not None and T <= h.end() <= T + ngay]
    return [(h, r[h.id][0] == "Đã gia hạn") for h in sorted(ds, key=lambda h: (h.end(), h.id))]


def lich_het_han(w: World, T: int) -> list[dict]:
    out = [{"tu": iso(T + 7 * i), "den": iso(T + 7 * i + 6), "tong": 0, "giaHan": 0} for i in range(TUAN)]
    for h, gh in sap_het(w, T, 7 * TUAN - 1):
        o = out[(h.end() - T) // 7]
        o["tong"] += 1
        o["giaHan"] += gh
    return out


def tra_tien_chua_ho_so(db: Session, w: World, T: int) -> list[dict]:
    """Khách quay lại đã chốt đơn Online mà chưa có hồ sơ mới (nối bằng Gmail, cùng luật SALES_BEFORE với phần tính gia hạn).

    Đơn không khớp Gmail nào trong web thì không vào đây: không biết là ai."""
    ai: dict[str, int] = {}
    for e in sorted(w.E.values(), key=lambda x: x.id):
        if g := norm_gmail_loose(e.gmail):
            ai.setdefault(g, e.sid)
    nguoi: dict[int, dict] = {}
    for o in db.scalars(select(M.SalesOrder).where(M.SalesOrder.customer_type == "Khách quay lại").order_by(M.SalesOrder.closed_on)):
        sid, d = ai.get(norm_gmail_loose(o.gmail)), d2n(o.closed_on)
        hs = w.person(sid) if sid else []
        if not hs or any(h.rd is not None and h.rd >= d - SALES_BEFORE for h in hs):
            continue
        cuoi = max(hs, key=lambda h: (h.end() is None, h.end() or 0))  # khoá chưa kích hoạt coi như còn
        nguoi.setdefault(sid, {"sid": sid, "h": cuoi, "d": d, "seller": o.seller, "goi": o.package_label, "het": cuoi.end() is not None and cuoi.end() < T})
    return sorted(nguoi.values(), key=lambda x: (not x["het"], x["h"].end() or 10**9, x["d"]))


# ------------------------------------------------------------------ Cần để mắt
def _don(ds: list[dict], T: int) -> dict:
    """Đơn trong sheet: không có tên khách trong file gộp, chỉ chỗ bằng tên tab + số dòng."""
    cho = lambda x: T - d2n(dt.date.fromisoformat(x["ngay"]))  # noqa: E731
    return _bang(["Ngày chốt", "Đơn", "Người chốt", "Tình trạng", "Đã chờ", "Chỗ trong sheet"],
                 [{"sid": None, "o": [fmt(d2n(dt.date.fromisoformat(x["ngay"]))), f'{TEN_MANG[x["mang"]]} · {x["goi"]}', x["ai"], x["giao"], f"{cho(x)} ngày", f'{x["tab"]} · dòng {x["dong"]}'] } for x in ds])


def _qua(ds: list[dict], T: int, ngay: int) -> list[dict]:
    moc = n2d(T - ngay).isoformat()
    return [x for x in ds if x["ngay"] < moc]


def _muc_sach(db, w, T, o):
    ds = _qua(o["chuaNhan"], T, CHO_SACH) if o else []
    return len(ds), f"Đơn quá {CHO_SACH} ngày, sheet còn ghi chưa giao sách", "", lambda: _don(ds, T)


def _muc_het_han(db, w, T, o):
    tat_ca = sap_het(w, T)
    ds = [h for h, gh in tat_ca if not gh]
    return len(ds), f"Học viên hết hạn trong {SAP_HET} ngày tới, chưa gia hạn", f"trên {len(tat_ca)} hồ sơ", lambda: _bang(
        ["Học viên", "Mã", "Gói", "Hết hạn", "Còn"],
        [{"sid": h.sid, "o": [h.fb, h.code, h.goi, fmt(h.end()), f"{h.end() - T} ngày"]} for h in ds])


def _muc_chua_ho_so(db, w, T, o):
    ds = tra_tien_chua_ho_so(db, w, T)
    het = sum(x["het"] for x in ds)
    return len(ds), "Khách quay lại đã trả tiền, chưa có hồ sơ", f"{het} người khoá cũ đã hết" if het else "", lambda: _bang(
        ["Học viên", "Khoá cũ", "Hết hạn khoá cũ", "Ngày trả tiền", "Gói mua", "Người chốt"],
        [{"sid": x["sid"], "do": x["het"], "o": [x["h"].fb, x["h"].code, fmt(x["h"].end()) if x["h"].end() is not None else "chưa học", fmt(x["d"]), x["goi"], x["seller"].strip()]} for x in ds])


def _muc_nhac(db, w, T, o):
    n = tro_ly.nhac_tra_bai() or {}
    ds = sorted((x for x in n.get("ds") or [] if x.get("nhom") == "ton" and not x.get("gian")), key=lambda x: -(x.get("tre") or x.get("im") or 0))
    nghi = sum(1 for x in ds if x.get("don"))
    ma = {k: h for h in w.E.values() for k in (h.base, h.code)}

    def dong():
        out = []
        for x in ds:
            h = next((ma[m] for m in x.get("ma") or [] if m in ma), None)
            out.append({"sid": h.sid if h else None, "o": [h.fb if h else x.get("ten") or "", ", ".join(x.get("ma") or []), f'{x.get("im") or 0} ngày', f'{x.get("lien") or 0} lần', "Đợt nghỉ" if x.get("don") else "Thường"]})
        return _bang(["Học viên", "Mã", "Im lặng", "Đã nhắc", "Dồn từ"], out)

    return len(ds), "Nhắc trả bài đang dồn", f"{nghi} người dồn từ đợt nghỉ" if nghi else "", dong


def _muc_giao(db, w, T, o):
    ds = _qua(o["chuaGhiGiao"], T, CHO_GHI) if o else []
    return len(ds), f"Đơn chốt quá {CHO_GHI} ngày, chưa ghi tình trạng giao", "", lambda: _don(ds, T)


def _muc_cskh(db, w, T, o):
    ds = [v for v in w.task_list(T)["overdue"] if not v["done"]]
    return len(ds), "Việc CSKH còn tồn", "", lambda: _bang(
        ["Học viên", "Mã", "Việc", "Ngày"], [{"sid": v["enrollment"]["studentId"], "o": [v["enrollment"]["fb"], v["enrollment"]["code"], v["text"], fmt_s(d2n(dt.date.fromisoformat(v["day"])))]} for v in ds])


# Thứ tự = mức cần xem trước: tiền khách đã trả, rồi gia hạn, rồi việc tồn
MUC = {"sach": _muc_sach, "chuaHoSo": _muc_chua_ho_so, "hetHan": _muc_het_han, "nhac": _muc_nhac, "giao": _muc_giao, "cskh": _muc_cskh}


def can_de_mat(db: Session, w: World, T: int, o: dict | None) -> list[dict]:
    """Mọi dòng vượt ngưỡng, theo thứ tự ưu tiên. Toàn cảnh chỉ hiện TOI_DA dòng đầu."""
    out = []
    for k, f in MUC.items():
        n, ten, phu, _ = f(db, w, T, o)
        if n >= NGUONG[k]:
            out.append({"ma": k, "n": n, "ten": ten, "phu": phu})
    return out


def danh_sach(db: Session, w: World, T: int, o: dict | None, ma: str) -> dict:
    n, ten, phu, bang = MUC[ma](db, w, T, o)
    return {"ma": ma, "n": n, "ten": ten, "phu": phu, **bang()}


# ------------------------------------------------------------------ Kiểm soát
MAY = "máy"  # người ghi của các lệnh chạy tay trên máy chủ
VIEC_QL = {
    "extra": "Cộng ngày", "bulk": "Cộng ngày hàng loạt", "bulk-undo": "Hoàn tác cộng hàng loạt", "extra-delete": "Bỏ ngày đã cộng",
    "extra-approve": "Duyệt cộng ngày", "reservation-approve": "Duyệt bảo lưu", "reservation-reject": "Không duyệt bảo lưu",
    "delete": "Duyệt xoá hồ sơ", "delete-reject": "Không duyệt xoá", "san-pham": "Sửa sản phẩm, giá", "staff-code": "Cấp mã đăng nhập",
}


def quan_ly_tu_quyet(db: Session) -> dict:
    """Việc người có vai Quản lý tự làm (nhật ký web), kèm việc cùng loại ghi tên "máy". Cộng hàng loạt ghi mỗi học viên một dòng ⇒ gộp lại thành một việc."""
    ql = {p.id for p in db.scalars(select(Staff)) if p.role == "ql" or p.shift_role == "ql"}
    gom: dict[tuple, dict] = {}
    for x in db.scalars(select(AuditLog).where(AuditLog.action.in_(VIEC_QL)).order_by(AuditLog.id)):
        ten, _, ma = x.actor.rpartition(" · ")
        if ma not in ql and not (x.actor == MAY and x.action != "san-pham"):  # máy nạp bảng giá ban đầu: không phải quyết định của ai
            continue
        nhieu = x.action.startswith("bulk")
        k = (x.action, x.actor, x.detail, f"{x.at:%Y%m%d%H%M}") if nhieu else (x.id,)
        o = gom.setdefault(k, {"viec": VIEC_QL[x.action], "ai": ten or x.actor, "luc": x.at.isoformat(timespec="minutes"), "chiTiet": x.detail, "ma": "" if nhieu else x.enrollment_code, "n": 0})
        o["n"] += 1
    ds = sorted(gom.values(), key=lambda o: o["luc"], reverse=True)
    bang = Counter((o["viec"], o["ai"]) for o in ds)
    ai = sorted({o["ai"] for o in ds})
    dau = db.scalar(select(AuditLog.at).order_by(AuditLog.id).limit(1))
    return {"tu": dau.date().isoformat() if dau else None, "ai": ai, "tong": len(ds),
            "bang": [{"viec": v, "n": [bang[v, a] for a in ai]} for v in VIEC_QL.values() if any(bang[v, a] for a in ai)], "moiNhat": ds[:GIU_NHAT_KY]}


def cskh(w: World, T: int) -> dict:
    """Nhắc trả bài theo ngày (máy chủ Trợ lý đã tính, ngày dạng "dd/mm", trả cũ trước mới sau) và việc CSKH tự đánh dấu tay mà máy chưa thấy tin."""
    tay = views.task_board(w, T, set())["selfMarked"]
    ai = Counter(x["by"] or "CSKH" for x in tay)
    ngay = [{k: x.get(k) for k in ("ngay", "toiHan", "xuLy", "rot", "nghi")} for x in (tro_ly.nhac_tra_bai() or {}).get("theoNgay") or []]
    return {"nhac": ngay[::-1], "danhDauTay": {"tong": len(tay), "ai": [{"ten": a, "n": n} for a, n in ai.most_common()]}}
