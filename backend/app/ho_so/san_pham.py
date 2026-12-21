"""Sản phẩm & giá (thầy 14/12/2026): giá, sách, combo KHÔNG viết cứng trong mã, quản lý tự sửa trên web (sau này chuyển sang giao diện giám đốc).

Bảng products, bốn loại:
  - mon:   món bán khi tạo hồ sơ (thầy 15/12: "module tạo hồ sơ giờ đây chỉ còn cho phép Tự học - Sửa bài - Đồng hành").
           Mỗi món: giá, "tính ngày theo" một gói của luật gói (trống = chưa chốt, Sales chưa chọn được), cờ gắn tag Đồng hành.
  - goi:   mỗi gói của luật gói (copilot/data/luat-goi.json) một dòng. Ở đây chỉ đổi giá và bật/tắt bán; số ngày, ưu đãi, bảo lưu vẫn theo luật gói.
  - sach:  sách, học liệu. Thêm mới được.
  - combo: một gói + một hay nhiều sách, có học phí và tiền sách riêng (hai ô này đúng hai ô trên phiếu chốt). Thêm mới được.
Không xoá, chỉ "ngừng bán". Gói ngừng bán = NGHỈ HƯU (thầy 15/12, như web lego): không chọn được khi tạo hồ sơ mới, nhưng luật gói
giữ nguyên nên khoá cũ vẫn tính ngày, bảo lưu, gia hạn, tra cứu, lọc như cũ tới khi khoá cuối hết hạn. Mỗi lần đổi ghi nhật ký (audit_log, action = san-pham).
Phiếu chốt của Trợ lý đọc GET /api/san-pham/dang-ban.

Giá thật chỉ nằm trong MySQL. Giá lúc mới dựng bảng đọc MỘT LẦN từ data-private của Trợ lý (tao-ho-so/gia-ban-dau.json, không lên git):
  {"goi": {"<mã gói>": <giá>}, "sach": ["<tên sách>"]}
Không có file thì gói chưa có giá, quản lý tự điền. Không nơi nào dùng file này làm giá dự phòng.
"""
from __future__ import annotations

import datetime as dt
import json
import re
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import JSON, Boolean, DateTime, Integer, SmallInteger, String, func, inspect, select, text
from sqlalchemy.orm import Mapped, Session, mapped_column

from ..core.config import get_settings
from ..core.db import Base, get_db
from ..core.models import AuditLog, _now
from ..core.ngay import n2d
from .deps import Me, current_user, require_ql, today
from .luat_goi import LUAT
from .rules import PACKAGES

VIEC = "san-pham"
GIA_TOI_DA = 1_000_000_000

router = APIRouter(prefix="/api/san-pham", tags=["Sản phẩm & giá"])


class Product(Base):
    __tablename__ = "products"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    kind: Mapped[str] = mapped_column(String(8), index=True)  # goi / sach / combo / mon
    name: Mapped[str] = mapped_column(String(60))  # gói: chính là mã gói (20W)
    package_code: Mapped[str | None] = mapped_column(String(4))  # gói, combo · món: tính ngày theo gói này (trống = chưa chốt)
    price: Mapped[int | None] = mapped_column(Integer)  # gói: học phí · sách: giá · combo: học phí. Trống = chưa có giá
    book_price: Mapped[int | None] = mapped_column(Integer)  # combo: tiền sách
    books: Mapped[list | None] = mapped_column(JSON)  # combo: id các sách (đổi tên sách thì combo theo)
    tag: Mapped[str | None] = mapped_column(String(20))  # món: TAG_DH = Sales chọn món này thì máy gắn tag Đồng hành (15/12)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    sort: Mapped[int] = mapped_column(SmallInteger, default=0)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)
    updated_by: Mapped[str] = mapped_column(String(80), default="")


TAG_DH = "dong-hanh"
# Món tạo sẵn MỘT LẦN (15/12, BÍ THƯ giao): tên lấy từ luat-goi.json mục sap_mo, không điền giá hay gói (chưa chốt thì Quản lý điền).
MON_DAU = [("TU_HOC", None), ("SUA_BAI", None), ("DONG_HANH", TAG_DH)]


def them_cot(db: Session) -> None:
    """Bảng products có từ 14/12, create_all không thêm cột cho bảng cũ: thiếu cột tag thì thêm (cột trống, không đụng dòng nào)."""
    if "tag" not in {c["name"] for c in inspect(db.connection()).get_columns("products")}:
        db.execute(text("ALTER TABLE products ADD COLUMN tag VARCHAR(20) NULL"))
        db.commit()


def dong_bo_goi(db: Session) -> None:
    """Bảng packages (khoá ngoại của hồ sơ) thiếu gói nào của luật gói thì thêm, như nap_lai. Gói mới (DH, TH 15/12) có ngay khi bật máy,
    không phải đợi lượt nạp sheet. Chỉ thêm, không sửa, không xoá."""
    from . import models as HM

    co = set(db.scalars(select(HM.Package.code)))
    for i, (k, v) in enumerate(PACKAGES.items()):
        if k not in co:
            db.add(HM.Package(code=k, days=v["days"], bonus_days=v["bonus"], allow_reservation=v["res"], weeks_label=v["weeks"], sort=i))
    db.flush()


def file_ban_dau() -> Path | None:
    d = get_settings().tro_ly_dir.strip()
    return Path(d).parent / "tao-ho-so" / "gia-ban-dau.json" if d else None


def nap_ban_dau(db: Session, f: Path | None = None) -> None:
    """Lúc bật máy: gói nào của luật gói chưa có dòng thì thêm (chưa có giá). Giá ban đầu chỉ nạp MỘT LẦN, khi đủ hai điều:
    nhật ký chưa có việc san-pham nào, và bảng chưa có sách, combo hay giá nào. Bảng đã có sẵn mà nhật ký trống (bản 12:06 ngày 14/12)
    thì chỉ ghi dấu, không nạp. Nhờ dấu đó, sau này xoá hết bảng cũng không nạp lại."""
    them_cot(db)
    dong_bo_goi(db)
    ghi = lambda cau: db.add(AuditLog(day=_now().date(), actor="máy", enrollment_code="", action=VIEC, detail=cau))  # noqa: E731
    co_dau = db.scalar(select(func.count()).select_from(AuditLog).where(AuditLog.action == VIEC))
    co_san = db.scalar(select(func.count()).select_from(Product).where((Product.kind != "goi") | Product.price.is_not(None)))
    co = {p.package_code: p for p in db.scalars(select(Product).where(Product.kind == "goi"))}
    for i, g in enumerate(PACKAGES):
        if g not in co:
            co[g] = Product(kind="goi", name=g, package_code=g, sort=i)
            db.add(co[g])
    f = f or file_ban_dau()
    if not co_dau and co_san:
        ghi("Bảng giá đã có sẵn, không nạp lại giá ban đầu")
    elif not co_dau and f and f.is_file():
        dau = json.loads(f.read_text(encoding="utf-8"))
        for g, gia in (dau.get("goi") or {}).items():
            if g in co:
                co[g].price = int(gia)
        for i, ten in enumerate(dau.get("sach") or []):
            db.add(Product(kind="sach", name=str(ten), sort=i))
        ghi("Nạp bảng giá ban đầu")
    db.flush()
    if not db.scalar(select(func.count()).select_from(AuditLog).where(AuditLog.action == VIEC, AuditLog.detail.like("Tạo sẵn các món%"))):
        sm = LUAT.get("sap_mo") or {}
        moi = [(sm[k].get("ten") or k, tag) for k, tag in MON_DAU if isinstance(sm.get(k), dict)]
        da = {p.name.casefold() for p in db.scalars(select(Product).where(Product.kind == "mon"))}
        moi = [(ten, tag) for ten, tag in moi if ten.casefold() not in da]
        for i, (ten, tag) in enumerate(moi):
            db.add(Product(kind="mon", name=ten, tag=tag, sort=i))
        if moi:
            ghi("Tạo sẵn các món " + ", ".join(ten for ten, _ in moi) + " (chưa có giá, chưa chọn cách tính ngày)")
    db.commit()


def tat_ca(db: Session) -> list[Product]:
    ds = db.scalars(select(Product).order_by(Product.sort, Product.id))
    return [p for p in ds if p.kind != "goi" or p.package_code in PACKAGES]


def ten_goi_ban(ds) -> dict[str, str]:
    """19/12 (BÍ THƯ, lỗi combo Sửa bài): mã gói → tên gói đang bán qua món (20W → "Sửa bài", DH → "Đồng hành", TH → "Tự học").
    Combo lưu mã gói tính ngày; combo theo 20W chính là combo Sửa bài."""
    ra: dict[str, str] = {}
    for p in ds:
        if p.kind == "mon" and p.active and p.package_code in PACKAGES:
            ra.setdefault(p.package_code, p.name)
    return ra


def goi_ban(ds) -> set[str]:
    """Mã gói combo được dùng: gói đang bán riêng + gói mà một món đang bán tính ngày theo."""
    ds = list(ds)
    return {g.package_code for g in ds if g.kind == "goi" and g.active} | set(ten_goi_ban(ds))


def vi_sao_khong_ban(p: Product, theo_id: dict[int, Product]) -> str:
    """Combo đang bật nhưng có món đã ngừng bán thì Sales không thấy combo đó.
    Gói: 20W nghỉ hưu nhưng món "Sửa bài" (tính theo 20W) còn bán thì combo vẫn bán (19/12)."""
    if p.kind != "combo" or not p.active:
        return ""
    co_goi = any(g.kind == "goi" for g in theo_id.values())
    tat = [p.package_code] if co_goi and p.package_code not in goi_ban(theo_id.values()) else []
    tat += [theo_id[i].name for i in p.books or [] if i in theo_id and not theo_id[i].active]
    return f"Sales chưa thấy combo này: {', '.join(tat)} đã ngừng bán" if tat else ""


def qua_mon(ds: list[Product]) -> set[str]:
    """Gói đang được bán qua một món đang bán."""
    return {p.package_code for p in ds if p.kind == "mon" and p.active and p.package_code in PACKAGES}


def goi_tao_moi(db: Session) -> set[str]:
    """Gói được ghi vào hồ sơ MỚI (tạo mới hay gia hạn): gói đang bán + gói mà món đang bán tính ngày theo.
    Bảng chưa có dòng gói nào (máy mới, bài kiểm cũ) thì mọi gói của luật gói, như trước 15/12."""
    ds = tat_ca(db)
    if not any(p.kind == "goi" for p in ds):
        return set(PACKAGES)
    return {p.package_code for p in ds if p.active and p.kind in ("goi", "mon") and p.package_code in PACKAGES}


def loi_goi_moi(db: Session, goi: str, mon: int | None) -> str:
    """Câu lỗi khi hồ sơ mới chọn gói nghỉ hưu, hay món không còn bán. Rỗng = được."""
    if mon is not None:
        p = db.get(Product, mon)
        if not p or p.kind != "mon" or not p.active:
            return "Gói này không còn bán."
        if p.package_code != goi:
            return "Gói này chưa chọn cách tính ngày." if not p.package_code else "Cách tính ngày không khớp gói đã chọn."
        return ""
    return "" if goi in goi_tao_moi(db) else "Gói này đã nghỉ hưu, không bán mới. Chọn một gói đang bán."


@router.get("")
def xem(db: Session = Depends(get_db), me: Me = Depends(require_ql)):
    ds = tat_ca(db)
    theo_id = {p.id: p for p in ds}
    nk = db.scalars(select(AuditLog).where(AuditLog.action == VIEC).order_by(AuditLog.id.desc()).limit(30))
    return {
        # 19/12: ô Gói của combo. Gói đang bán qua món trước (Tự học, Sửa bài, Đồng hành theo thứ tự món), rồi gói đang bán riêng
        "goiBan": [{"ma": g, "ten": n} for g, n in ten_goi_ban(ds).items()]
        + [{"ma": g, "ten": None} for g in PACKAGES if g not in ten_goi_ban(ds) and (g in goi_ban(ds) or not any(x.kind == "goi" for x in ds))],
        "items": [{"id": p.id, "kind": p.kind, "name": p.name, "package": p.package_code, "price": p.price, "bookPrice": p.book_price,
                   "books": [i for i in p.books or [] if i in theo_id], "active": p.active, "tagDH": p.tag == TAG_DH, "warning": vi_sao_khong_ban(p, theo_id)} for p in ds],
        "history": [{"at": x.at.isoformat(timespec="minutes"), "by": x.actor, "text": x.detail} for x in nk],
    }


@router.get("/dang-ban")
def dang_ban(db: Session = Depends(get_db), me: Me = Depends(current_user)):
    """Bảng giá cho phiếu chốt: chỉ những món đang bán. Giá null = chưa có giá, Sales gõ tay.
    mon (15/12): món bán khi tạo hồ sơ. goi = mã gói ghi vào hồ sơ (null = chưa chốt, chưa chọn được); tagDH = máy gắn tag Đồng hành.
    goi (danh sách gói) chỉ còn gói chưa nghỉ hưu. goiMoi = các mã gói được ghi vào hồ sơ mới."""
    ds = tat_ca(db)
    theo_id = {p.id: p for p in ds}
    return {
        # gói đã có món bán thay (Sửa bài tính theo 20W, Đồng hành theo DH…) thì không hiện riêng: Sales chọn món
        "goi": [{"ma": p.package_code, "gia": p.price} for p in ds if p.kind == "goi" and p.active and p.package_code not in qua_mon(ds)],
        "sach": [{"ten": p.name, "gia": p.price} for p in ds if p.kind == "sach" and p.active],
        "combo": [{"ten": p.name, "goi": p.package_code, "tenGoi": ten_goi_ban(ds).get(p.package_code), "hocPhi": p.price, "tienSach": p.book_price or 0, "sach": [theo_id[i].name for i in p.books or [] if i in theo_id]}
                  for p in ds if p.kind == "combo" and p.active and not vi_sao_khong_ban(p, theo_id)],
        "mon": [{"id": p.id, "ten": p.name, "gia": p.price, "goi": p.package_code if p.package_code in PACKAGES else None, "tagDH": p.tag == TAG_DH}
                for p in ds if p.kind == "mon" and p.active],
        "goiMoi": sorted(goi_tao_moi(db), key=list(PACKAGES).index),
    }


class SanPhamIn(BaseModel):
    id: int | None = None
    kind: Literal["goi", "sach", "combo", "mon"]
    name: str = ""
    package: str | None = None
    price: int | None = None
    bookPrice: int | None = None
    books: list[int] = []
    active: bool = True
    tagDH: bool = False  # món


def _tien(v: int | None) -> str:
    return "chưa có giá" if v is None else f"{v:,}".replace(",", ".") + "đ"  # thầy 15/12: 1.700.000đ


def _loi(cau: str):
    raise HTTPException(400, cau)


@router.post("")
def luu(b: SanPhamIn, db: Session = Depends(get_db), me: Me = Depends(require_ql), T: int = Depends(today)):
    p = db.get(Product, b.id) if b.id else None
    if b.id and (not p or p.kind != b.kind):
        raise HTTPException(404, "Không thấy sản phẩm này")
    if b.kind == "goi" and not p:
        _loi("Gói học mới phải khai số ngày ở luật gói trước")
    for v in (b.price, b.bookPrice):
        if v is not None and not 0 <= v <= GIA_TOI_DA:
            _loi("Giá chưa đúng")

    ten = p.name if b.kind == "goi" else re.sub(r"\s+", " ", b.name).strip()
    if not ten:
        _loi("Chưa có tên")
    if len(ten) > 60:
        _loi("Tên dài quá 60 ký tự")
    if b.kind == "sach" and "+" in ten:
        _loi("Tên sách không dùng dấu +, vì phiếu chốt ngăn các sách bằng dấu +")
    ds = tat_ca(db)
    if any(x.kind == b.kind and x is not p and x.name.casefold() == ten.casefold() for x in ds):
        _loi(f"Đã có “{ten}”")

    goi, sach, tien_sach = (p.package_code if b.kind == "goi" else None), None, None
    tag = (TAG_DH if b.tagDH else None) if b.kind == "mon" else None
    if b.kind == "mon":
        goi = b.package or None
        if goi is not None and goi not in PACKAGES:
            _loi("Gói tính ngày không có trong luật gói")
    ten_sach = {x.id: x.name for x in ds if x.kind == "sach"}
    if b.kind == "combo":
        goi, sach, tien_sach = b.package, list(dict.fromkeys(b.books)), b.bookPrice or 0
        if goi not in PACKAGES:
            _loi("Chưa chọn gói cho combo")
        if (not p or p.package_code != goi) and any(x.kind == "goi" for x in ds) and goi not in goi_ban(ds):
            _loi("Gói này không còn bán. Chọn Tự học, Sửa bài, Đồng hành hoặc một gói đang bán.")
        if not b.price:
            _loi("Combo phải có học phí")
        if any(i not in ten_sach for i in sach):
            _loi("Có sách không còn trong danh mục")
        if tien_sach and not sach:
            _loi("Có tiền sách thì phải chọn sách")

    nhan = {"goi": "Gói", "sach": "Sách", "combo": "Combo", "mon": "Gói"}[b.kind] + f" {ten}"
    ten_ban = ten_goi_ban(ds)
    goi_txt = lambda g: f"{ten_ban[g]} ({g})" if g in ten_ban else str(g)  # noqa: E731
    ngay = lambda g: f"tính ngày theo {g}" if g else "chưa chọn cách tính ngày"  # noqa: E731
    mon = lambda ids: " + ".join(ten_sach.get(i, "?") for i in ids or []) or "không sách"  # noqa: E731
    if not p:
        chi = ([_tien(b.price)] if b.kind == "sach" else [ngay(goi), _tien(b.price)] + (["gắn tag Đồng hành"] if tag else []) if b.kind == "mon"
               else [goi_txt(goi), f"học phí {_tien(b.price)}", mon(sach), f"tiền sách {_tien(tien_sach)}"])
        viec = f"{nhan}: thêm mới, " + ", ".join(chi)
        p = Product(kind=b.kind, sort=max((x.sort for x in ds if x.kind == b.kind), default=-1) + 1)
        db.add(p)
    else:
        doi = []
        if p.name != ten:
            doi.append(f"đổi tên từ “{p.name}”")
        if p.package_code != goi:
            doi.append(f"{ngay(p.package_code)} → {ngay(goi)}" if b.kind == "mon" else f"gói {goi_txt(p.package_code)} → {goi_txt(goi)}")
        if b.kind == "mon" and p.tag != tag:
            doi.append("gắn tag Đồng hành" if tag else "bỏ gắn tag Đồng hành")
        if p.price != b.price:
            doi.append(f"{'học phí' if b.kind == 'combo' else 'giá'} {_tien(p.price)} → {_tien(b.price)}")
        if b.kind == "combo" and (p.books or []) != sach:
            doi.append(f"{mon(p.books)} → {mon(sach)}")
        if b.kind == "combo" and (p.book_price or 0) != tien_sach:
            doi.append(f"tiền sách {_tien(p.book_price or 0)} → {_tien(tien_sach)}")
        if p.active != b.active:
            doi.append(("bán lại" if b.active else "ngừng bán") + (", khoá cũ vẫn chạy như cũ" if b.kind == "goi" and not b.active else ""))
        if not doi:
            return {"ok": True, "id": p.id, "changed": False}
        viec = f"{nhan}: " + ", ".join(doi)
    p.name, p.package_code, p.price, p.books, p.book_price, p.active, p.tag = ten, goi, b.price, sach, tien_sach, b.active, tag
    p.updated_at, p.updated_by = _now(), me.label
    db.add(AuditLog(day=n2d(T), actor=me.label, enrollment_code="", action=VIEC, detail=viec))
    db.commit()
    return {"ok": True, "id": p.id, "changed": True}
