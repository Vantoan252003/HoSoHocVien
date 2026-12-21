"""Điền MỘT LẦN giá và "tính ngày theo" cho các món, cho gói cũ nghỉ hưu, theo lời thầy đã chốt (15/12).
Không dùng phiên đăng nhập của ai: ghi thẳng bằng đường lưu của bảng Sản phẩm & giá (san_pham.luu), nhật ký ghi người là
"máy · <ghi trong file>". Số nằm trong file ngoài git (giá không viết cứng trong mã), ví dụ van-hanh/so-xay-dung/mon-15-12.json:
  {"ghi": "lời thầy 15/12", "mon": [{"ten": "...", "goi": "DH", "gia": 4900000}], "nghi_huu": ["20W", "12W", "8W"]}
Đổi tên một gói: thêm "ten_cu" (tên đang có trong bảng), "ten" là tên mới; nhật ký ghi "đổi tên từ …".

Chạy trong thư mục backend:
    .venv/bin/python -m scripts.nap_mon <file>                 xem trước, không ghi gì
    .venv/bin/python -m scripts.nap_mon <file> --that          sao lưu CSDL (scripts/sao-luu.sh) rồi điền món
    .venv/bin/python -m scripts.nap_mon <file> --that --nghi-huu    như trên, rồi cho các gói trong nghi_huu nghỉ hưu
Cho nghỉ hưu chỉ khi mọi món trong file đã có gói tính ngày nằm trong luật gói, và app đang chạy đã biết các gói đó
(khởi động lại sau khi luật gói thêm gói mới), nếu không Sales sẽ không chọn được món nào.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import app.models_all  # noqa: E402,F401
from sqlalchemy import select  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.ho_so import san_pham as S  # noqa: E402
from app.ho_so.rules import PACKAGES, d2n  # noqa: E402

GOC = Path(__file__).resolve().parent.parent.parent


def ke_hoach(db: Session, cfg: dict) -> tuple[list[tuple[S.Product, S.SanPhamIn]], list[str]]:
    """(việc cần ghi, lỗi). Không ghi gì."""
    viec, loi = [], []
    mon = {p.name.casefold(): p for p in db.scalars(select(S.Product).where(S.Product.kind == "mon"))}
    for x in cfg.get("mon") or []:
        p = mon.get(str(x["ten"]).casefold()) or (mon.get(str(x["ten_cu"]).casefold()) if x.get("ten_cu") else None)
        if not p:
            loi.append(f"Không thấy gói “{x.get('ten_cu') or x['ten']}” trong bảng")
        elif x.get("goi") not in PACKAGES:
            loi.append(f"Gói “{x['ten']}”: cách tính ngày {x.get('goi')} chưa có trong luật gói")
        else:
            viec.append((p, S.SanPhamIn(id=p.id, kind="mon", name=str(x["ten"]), package=x["goi"], price=int(x["gia"]), active=True, tagDH=p.tag == S.TAG_DH)))
    return viec, loi


def lam(db: Session, cfg: dict, T: int, nghi_huu: bool = False) -> list[str]:
    S.nap_ban_dau(db)  # cột, gói của luật gói (DH, TH), ba món: có rồi thì thôi
    viec, loi = ke_hoach(db, cfg)
    if loi:
        raise SystemExit("Dừng, chưa ghi gì: " + "; ".join(loi))
    me = SimpleNamespace(id="", label="máy · " + str(cfg.get("ghi") or "nạp một lần"), role="ql")
    ra = []
    for p, b in viec:
        r = S.luu(b, db, me, T)
        ra.append(f"Gói {b.name}: {'đã ghi' if r['changed'] else 'không đổi'}")
    if nghi_huu:
        goi = {p.package_code: p for p in db.scalars(select(S.Product).where(S.Product.kind == "goi"))}
        for g in cfg.get("nghi_huu") or []:
            p = goi.get(g)
            if not p:
                ra.append(f"Gói {g}: không có trong bảng, bỏ qua")
                continue
            r = S.luu(S.SanPhamIn(id=p.id, kind="goi", name=p.name, price=p.price, active=False), db, me, T)
            ra.append(f"Gói {g}: {'cho nghỉ hưu' if r['changed'] else 'đã nghỉ hưu từ trước'}")
    return ra


def main() -> None:
    import datetime as dt

    from app.core.db import SessionLocal

    a = argparse.ArgumentParser()
    a.add_argument("file")
    a.add_argument("--that", action="store_true")
    a.add_argument("--nghi-huu", action="store_true")
    o = a.parse_args()
    cfg = json.loads(Path(o.file).read_text(encoding="utf-8"))
    T = d2n(dt.date.today())
    with SessionLocal() as db:
        if not o.that:
            viec, loi = ke_hoach(db, cfg)
            for p, b in viec:
                print(f"Sẽ ghi: gói {p.name}{' → tên ' + b.name if b.name != p.name else ''} → tính ngày theo {b.package}, giá {b.price:,} đ (đang: {p.package_code or 'chưa chọn'}, {p.price})")
            if o.nghi_huu:
                print("Sẽ cho nghỉ hưu:", ", ".join(cfg.get("nghi_huu") or []))
            print("Lỗi:", "; ".join(loi) if loi else "không")
            return
        subprocess.run([str(GOC / "scripts" / "sao-luu.sh")], check=True)
        for x in lam(db, cfg, T, o.nghi_huu):
            print(x)


if __name__ == "__main__":
    main()
